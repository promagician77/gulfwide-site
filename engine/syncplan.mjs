// Planning the map sync: which features to add, update and delete, which rows stay off the
// map and why, and the schema guard that stops one node's update if its columns drifted.
import { STANDARD, NODES } from './standard.mjs';
import { toFeature } from './geo.mjs';
import { recordsFromStandard } from './rollup.mjs';

export const HELD_REASON = {
  'no-location': 'No coordinates yet',
  'outside-node': 'Point outside the node; waiting for the node lead',
  'outside-area': 'Point outside the Gulf study area',
  swapped: 'Coordinates look swapped',
  'lon-sign': 'Longitude missing its minus sign',
  'dup-id': 'Project ID appears twice',
};

// Every standard column must be on the node sheet with its standard type.
export function checkSchema(sheet) {
  const problems = [];
  for (const f of STANDARD) {
    const col = sheet.columns.find((c) => c.title === f.title);
    if (!col) problems.push({ title: f.title, expected: f.type, found: null, text: `Column "${f.title}" not found` });
    else if (col.type !== f.type) problems.push({ title: f.title, expected: f.type, found: col.type, text: `Column "${f.title}" is ${col.type}, expected ${f.type}` });
  }
  return problems;
}

// sheetsByCode: standardized node sheets as returned by the API (level=2).
// existing: features currently in the layer, each { attributes: { OBJECTID, project_id, row_hash, node } }.
export function planSync(sheetsByCode, existing) {
  const guard = {};
  const stoppedNodes = new Set();
  const records = [];
  for (const n of NODES) {
    const sheet = sheetsByCode[n.code];
    if (!sheet) { guard[n.code] = [{ text: 'Sheet not returned' }]; stoppedNodes.add(n.name); continue; }
    const problems = checkSchema(sheet);
    if (problems.length) { guard[n.code] = problems; stoppedNodes.add(n.name); continue; }
    records.push(...recordsFromStandard(sheet));
  }
  // duplicate IDs across the whole program are held, never guessed
  const count = {};
  for (const r of records) if (r.id) count[r.id] = (count[r.id] || 0) + 1;
  const held = [];
  const features = new Map();
  for (const r of records) {
    if (!r.id) { held.push({ id: null, node: r.node, name: r.name, reason: 'No Project ID' }); continue; }
    if (count[r.id] > 1) { held.push({ id: r.id, node: r.node, name: r.name, reason: HELD_REASON['dup-id'] }); continue; }
    if (r.mapStatus !== 'mapped') { held.push({ id: r.id, node: r.node, name: r.name, reason: HELD_REASON[r.mapStatus] || r.mapStatus }); continue; }
    features.set(r.id, toFeature(r));
  }
  const existingById = new Map();
  for (const f of existing) existingById.set(f.attributes.project_id, f.attributes);
  const adds = [], updates = [], deletes = [];
  let unchanged = 0;
  for (const [id, f] of features) {
    const ex = existingById.get(id);
    if (!ex) adds.push(f);
    else if (ex.row_hash !== f.attributes.row_hash) updates.push({ geometry: f.geometry, attributes: { ...f.attributes, OBJECTID: ex.OBJECTID } });
    else unchanged++;
  }
  for (const [id, ex] of existingById) {
    if (features.has(id)) continue;
    // a node whose sheet failed the guard keeps its points until the sheet is fixed
    if (stoppedNodes.has(ex.node)) continue;
    deletes.push(ex.OBJECTID);
  }
  return { adds, updates, deletes, unchanged, held, guard, stoppedNodes: [...stoppedNodes], mappedCount: features.size, recordCount: records.length };
}

export function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
