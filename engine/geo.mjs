// Location checks and the ArcGIS feature shape.
import { STUDY_AREA } from './standard.mjs';

const inBox = (lat, lon, b) => lat >= b.latMin && lat <= b.latMax && lon >= b.lonMin && lon <= b.lonMax;

// Classify a coordinate pair against the node's area and the Gulf study area.
// Returns { status, lat, lon } where lat/lon are the corrected values when a fix is unambiguous.
export function classifyLocation(lat, lon, node) {
  const has = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!has(lat) || !has(lon)) return { status: 'no-location', lat: has(lat) ? lat : null, lon: has(lon) ? lon : null };
  if (inBox(lat, lon, node.bbox)) return { status: 'ok', lat, lon };
  if (inBox(lon, lat, node.bbox)) return { status: 'swapped', lat: lon, lon: lat };
  if (lon > 0 && inBox(lat, -lon, node.bbox)) return { status: 'lon-sign', lat, lon: -lon };
  if (inBox(lat, lon, STUDY_AREA)) return { status: 'outside-node', lat, lon };
  return { status: 'outside-area', lat, lon };
}

// Fields of the hosted feature layer the sync writes to.
export const LAYER_FIELDS = [
  { name: 'OBJECTID', type: 'esriFieldTypeOID', alias: 'OBJECTID' },
  { name: 'project_id', type: 'esriFieldTypeString', alias: 'Project ID', length: 16 },
  { name: 'project_name', type: 'esriFieldTypeString', alias: 'Project Name', length: 120 },
  { name: 'node', type: 'esriFieldTypeString', alias: 'Node', length: 32 },
  { name: 'county', type: 'esriFieldTypeString', alias: 'County or Parish', length: 40 },
  { name: 'nbs_type', type: 'esriFieldTypeString', alias: 'NBS Type', length: 40 },
  { name: 'stage', type: 'esriFieldTypeString', alias: 'Stage', length: 32 },
  { name: 'health', type: 'esriFieldTypeString', alias: 'Health', length: 20 },
  { name: 'lead_partner', type: 'esriFieldTypeString', alias: 'Lead Partner', length: 80 },
  { name: 'est_cost', type: 'esriFieldTypeDouble', alias: 'Estimated Cost (USD)' },
  { name: 'funding_secured', type: 'esriFieldTypeDouble', alias: 'Funding Secured (USD)' },
  { name: 'acres', type: 'esriFieldTypeDouble', alias: 'Acres' },
  { name: 'shoreline_ft', type: 'esriFieldTypeDouble', alias: 'Shoreline (ft)' },
  { name: 'start_date', type: 'esriFieldTypeDateOnly', alias: 'Start Date' },
  { name: 'est_completion', type: 'esriFieldTypeDateOnly', alias: 'Est. Completion' },
  { name: 'last_reviewed', type: 'esriFieldTypeDateOnly', alias: 'Last Reviewed' },
  { name: 'sheet_row_url', type: 'esriFieldTypeString', alias: 'Open row in Smartsheet', length: 255 },
  { name: 'row_hash', type: 'esriFieldTypeString', alias: 'Row hash', length: 16 },
];

// FNV-1a over a canonical string: cheap change detection for the sync.
export function hash16(str) {
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0'));
}

export function toFeature(rec) {
  const attributes = {
    project_id: rec.id, project_name: rec.name, node: rec.node, county: rec.county, nbs_type: rec.type,
    stage: rec.stage, health: rec.health, lead_partner: rec.partner, est_cost: rec.cost, funding_secured: rec.secured,
    acres: rec.acres, shoreline_ft: rec.shoreline, start_date: rec.start, est_completion: rec.end,
    last_reviewed: rec.reviewed, sheet_row_url: rec.permalink,
  };
  const canon = JSON.stringify([attributes, rec.lat, rec.lon]);
  attributes.row_hash = hash16(canon);
  return { geometry: { x: rec.lon, y: rec.lat, spatialReference: { wkid: 4326 } }, attributes };
}

// Map Viewer link that opens the program web map centered on one project.
export function mapViewerLink(webmapId, rec, level = 15) {
  return `https://www.arcgis.com/apps/mapviewer/index.html?webmap=${encodeURIComponent(webmapId)}&center=${rec.lon},${rec.lat}&level=${level}`;
}
