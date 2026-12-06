import MiniSearch from 'minisearch';
import { TeamReference } from './teams-explorer';

export const getExplorer = () => {
  return new MiniSearch<TeamReference>({
    idField: 'id',
    storeFields: ['name', 'poolName', 'url'],
    fields: ['normalizedName', 'name', 'poolName'],
    searchOptions: {
      boost: { normalizedName: 3, name: 2 },
      fuzzy: 0.2,
    },
  });
};
