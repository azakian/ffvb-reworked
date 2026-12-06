import { inject, Injectable } from '@angular/core';
import { from, map, Observable, of, switchMap, throwError } from 'rxjs';
import { fromFetch } from 'rxjs/fetch';
import { SUPABASE_CLIENT } from '../core/supabase';
import { convertToTeamsReference, ExternalTeamReference, TeamReference } from './teams-explorer';

@Injectable()
export abstract class TeamExplorerRepository {
  abstract getTeams(): Observable<TeamReference[]>;
}

const GATHER_CSV_URL = 'data/gather.csv';

export function parseTeamsCsv(csv: string): (TeamReference & { id: string })[] {
  const [header, ...rows] = csv.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (!header) {
    return [];
  }

  const columns = header.split(',');
  const nameIndex = columns.indexOf('teamName');
  const poolNameIndex = columns.indexOf('poolName');
  const urlIndex = columns.indexOf('poolUrl');
  const normalizedName = columns.indexOf('normalizedTeamName');

  return rows.map((row) => {
    const cells = row.split(',');
    return {
      id: `${cells[nameIndex]}_${cells[poolNameIndex]}`,
      name: cells[nameIndex] ?? '',
      normalizedName: cells[normalizedName] ?? '',
      poolName: cells[poolNameIndex] ?? '',
      url: cells[urlIndex] ?? '',
    };
  });
}

export class TeamExplorerCsvProvider implements TeamExplorerRepository {
  getTeams(): Observable<TeamReference[]> {
    return fromFetch(GATHER_CSV_URL, {
      selector: (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load ${GATHER_CSV_URL}: ${response.status}`);
        }
        return response.text();
      },
    }).pipe(map(parseTeamsCsv));
  }
}

export class TeamExplorerSupabaseProvider implements TeamExplorerRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  // public getTeamResult(teamId: string, years?: string, seasonPhase?: 1 | 2): Observable<Results> {
  //   return from(
  //     this.supabase
  //       .rpc('get_full_results', {
  //         p_short_name: teamId,
  //         p_year: years,
  //         p_season_phase: seasonPhase,
  //       })
  //       .overrideTypes<ExternalResults>(),
  //   ).pipe(
  //     switchMap(({ data, error }) => {
  //       if (error) {
  //         return throwError(() => error);
  //       }

  //       return of(data) as Observable<ExternalResults>;
  //     }),
  //     map((externalResult) => convertToResults(externalResult)),
  //   );
  // }

  getTeams(): Observable<TeamReference[]> {
    return from(
      this.supabase.from('teams_reference').select('*').overrideTypes<ExternalTeamReference[]>(),
    ).pipe(
      switchMap(({ data, error }) => {
        if (error) {
          return throwError(() => error);
        }

        return of(data) as Observable<ExternalTeamReference[]>;
      }),
      map(convertToTeamsReference),
    );
  }
}
