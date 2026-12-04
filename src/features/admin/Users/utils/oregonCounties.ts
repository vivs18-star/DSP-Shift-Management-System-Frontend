import { getCountyOptionsForState } from '@/constants/usLocationData';

const OREGON_STATE = 'Oregon';

export const OREGON_COUNTY_OPTIONS = getCountyOptionsForState(
  OREGON_STATE
).sort((a, b) =>
  a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })
);

export const OREGON_GEOJSON_URL = '/geo/oregon-counties.geojson';
