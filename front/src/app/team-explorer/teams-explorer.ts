export interface ExternalTeamReference {
  id: number;
  team_name: string;
  season: string;
  codent: string;
  pool_code: string;
  pool_name: string;
  pool_url: string;
  normalized_team_name: string;
}

export interface TeamReference {
  id: string;
  name: string;
  poolName: string;
  normalizedName: string;
  url: string;
}

const convertToTeamReference = (externalTeamReference: ExternalTeamReference): TeamReference => {
  return {
    id: `${externalTeamReference.team_name}_${externalTeamReference.pool_name}`,
    name: externalTeamReference.team_name,
    normalizedName: externalTeamReference.normalized_team_name,
    poolName: externalTeamReference.pool_name,
    url: externalTeamReference.pool_url,
  };
};

export const convertToTeamsReference = (
  externalTeamsReference: ExternalTeamReference[],
): TeamReference[] => externalTeamsReference.map(convertToTeamReference);
