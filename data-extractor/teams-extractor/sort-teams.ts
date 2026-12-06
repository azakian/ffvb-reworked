// @ts-ignore
import * as fs from "fs";

// Utiliser "/" ou "\\" pour éviter que \t et \f soient interprétés comme des caractères d'échappement
const filePath = "./files/gather.csv";

interface LevelRule {
  rank: number;
  label: string;
  patterns: RegExp[];
}

const LEVEL_COLUMNS = [
  "poolcode",
  "poolname",
  "codent",
  "niveau",
  "level",
  "poule",
  "division",
];

const DEFAULT_LEVEL_RULES: LevelRule[] = [
  {
    rank: 6,
    label: "Poule d'équipe jeunes",
    patterns: [
      /\b(m1[1358]|m2[01]|u1[135789]|jeunes?|benjamin|minime|cadet|junior|poussin)\b/i,
      /^(8[fm]\d|m[3fm][a-z]|p[bl][a-z])$/i, // Codes poules jeunes courants
    ],
  },
  {
    rank: 1,
    label: "Elite",
    patterns: [
      /^e[afm][a-z]$/i,
      /\b(elite|élite|pro\s?[ab]|ligue\s?[ab]|eam)\b/i,
    ],
  },
  {
    rank: 2,
    label: "National",
    patterns: [
      /^[123][fm][a-z]$/i,
      /\bnational(e)?\b/i,
      /\babccs\b/i,
      /\bn[123]\b/i,
    ],
  },
  {
    rank: 3,
    label: "Pré-national",
    patterns: [/^pn[fm]$/i, /\bpr[eé][\s-]?nat/i],
  },
  {
    rank: 4,
    label: "Région",
    patterns: [/^r[123][fm]?$/i, /\br[eé]gional(e)?\b/i, /^li[a-z]{2}$/i],
  },
  {
    rank: 5,
    label: "Départemental",
    patterns: [
      /^(d[abcm][fmab]?|c[a-z]\d)$/i,
      /\bd[eé]partemental(e)?\b/i,
      /\b(d[1234][fm]?|competlib)\b/i,
      /^(pt|cd)[a-z0-9]+$/i,
    ],
  },
];

function parseCsvLine(line: string, separator: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function escapeCsvField(field: string, separator: string): string {
  if (
    field.includes(separator) ||
    field.includes('"') ||
    field.includes("\n") ||
    field.includes("\r")
  ) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

function getRowRank(row: Record<string, string>, headers: string[]): number {
  const poolCodeHeader = headers.find((h) => h.toLowerCase() === "poolcode");
  const otherHeaders = headers.filter(
    (h) =>
      h.toLowerCase() !== "poolcode" && LEVEL_COLUMNS.includes(h.toLowerCase()),
  );

  // 1. Test prioritaire sur poolCode
  if (poolCodeHeader && row[poolCodeHeader]) {
    const code = row[poolCodeHeader].trim();
    for (const rule of DEFAULT_LEVEL_RULES) {
      if (rule.patterns.some((regex) => regex.test(code))) return rule.rank;
    }
  }

  // 2. Fallback sur les autres colonnes (poolName, codent, etc.)
  const valuesToTest =
    otherHeaders.length > 0
      ? otherHeaders.map((h) => row[h] ?? "")
      : Object.values(row);

  for (const rule of DEFAULT_LEVEL_RULES) {
    if (
      valuesToTest.some((val) =>
        rule.patterns.some((regex) => regex.test(val.trim())),
      )
    ) {
      return rule.rank;
    }
  }

  return 99;
}

function normalizeTeamName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Supprime les accents
    .toLowerCase()
    .replace(/\s+/g, " ") // Réduit les espaces multiples
    .trim();
}

function writeSortedFile(originalFilePath: string, csvContent: string): void {
  const normalizedPath = originalFilePath.replace(/\\/g, "/");
  const lastSlashIndex = normalizedPath.lastIndexOf("/");

  const dir =
    lastSlashIndex !== -1 ? normalizedPath.slice(0, lastSlashIndex) : ".";
  const fileNameWithExt =
    lastSlashIndex !== -1
      ? normalizedPath.slice(lastSlashIndex + 1)
      : normalizedPath;
  const baseName = fileNameWithExt.replace(/\.csv$/i, "");

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const _timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const _fullFileName = `sorted_${baseName}_${_timestamp}.csv`;
  const _filePath = `${dir}/${_fullFileName}`;

  fs.writeFileSync(_filePath, csvContent, "utf8");
  console.log(`Fichier CSV généré: ${_filePath}`);
}

async function main() {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Fichier introuvable : ${filePath}`);
  }

  const rawContent = fs.readFileSync(filePath, "utf8");
  const lines = rawContent
    .split(/\r?\n/)
    .filter((line: string) => line.trim().length > 0);

  if (lines.length <= 1) {
    console.warn("Le fichier CSV est vide ou ne contient que des en-têtes.");
    return;
  }

  const headerLine = lines[0];
  const separator =
    headerLine.includes(";") && !headerLine.includes(",") ? ";" : ",";
  const headers = parseCsvLine(headerLine, separator).map((h) => h.trim());

  const rows = lines.slice(1).map((line: string) => {
    const cols = parseCsvLine(line, separator);
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = cols[idx] ?? "";
    });
    return { record, rawColumns: cols };
  });

  const teamNameHeader = headers.find((h) => h.toLowerCase() === "teamname");

  // Tri : National (1) -> Régional (2) -> Départemental (3) -> Autres (99)
  rows.sort(
    (a, b) => getRowRank(a.record, headers) - getRowRank(b.record, headers),
  );

  // Ajout de la colonne normalizedTeamName
  const newHeaderLine = `${headerLine}${separator}normalizedTeamName`;
  const sortedLines = rows.map((row) => {
    const normalized = teamNameHeader
      ? normalizeTeamName(row.record[teamNameHeader] ?? "")
      : "";
    return [...row.rawColumns, normalized]
      .map((col) => escapeCsvField(col, separator))
      .join(separator);
  });

  const outputCsv = [newHeaderLine, ...sortedLines].join("\n");

  writeSortedFile(filePath, outputCsv);
}

main().catch(console.error);
