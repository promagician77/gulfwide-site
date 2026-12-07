// Report column merge model, the Gulfwide roll-up, and the per-node metrics.
import { STANDARD, STAGES, HEALTH, NOW, NODES, nodeByName } from './standard.mjs';
import { rowsAsObjects } from './sheetio.mjs';
import { classifyLocation } from './geo.mjs';
import { daysBetween } from './rng.mjs';

// Smartsheet report builder: the Primary column of every source sheet is one report column;
// every other column is offered once per unique (column name + column type).
export function reportColumnChoices(sheets) {
  const map = new Map();
  map.set('\u0000primary', { title: 'Primary', type: 'PRIMARY', sheets: sheets.map((s) => s.name) });
  for (const s of sheets) for (const c of s.columns) {
    if (c.primary) continue;
    const key = c.title + '\u0000' + c.type;
    if (!map.has(key)) map.set(key, { title: c.title, type: c.type, sheets: [] });
    map.get(key).sheets.push(s.name);
  }
  return [...map.values()].sort((a, b) => a.title.localeCompare(b.title) || a.type.localeCompare(b.type));
}

export function mergeSummary(sheets) {
  const choices = reportColumnChoices(sheets);
  const byTitle = {};
  for (const c of choices) (byTitle[c.title] = byTitle[c.title] || []).push(c);
  const split = Object.entries(byTitle).filter(([, v]) => v.length > 1).map(([title, v]) => ({ title, types: v.map((x) => ({ type: x.type, sheets: x.sheets.length })) }));
  const std = STANDARD.filter((f) => !f.primary).map((f) => {
    const hit = choices.find((c) => c.title === f.title && c.type === f.type);
    return { title: f.title, type: f.type, foundIn: hit ? hit.sheets.length : 0 };
  });
  return {
    choices: choices.length,
    columnsAcrossSheets: sheets.reduce((s, x) => s + x.columns.length, 0),
    singleSheetChoices: choices.filter((c) => c.sheets.length === 1).length,
    split,
    standardInAll: std.filter((s) => s.foundIn === sheets.length).length,
    standardTotal: std.length,
    std,
    list: choices.map((c) => ({ title: c.title, type: c.type, foundIn: c.sheets.length })),
  };
}

const T = Object.fromEntries(STANDARD.map((f) => [f.key, f.title]));

export function recordsFromStandard(sheet) {
  return rowsAsObjects(sheet).map((r) => {
    const rec = { rowId: r._rowId, permalink: r._permalink };
    for (const f of STANDARD) rec[f.key] = r[f.title];
    const node = nodeByName[rec.node];
    const loc = classifyLocation(rec.lat, rec.lon, node);
    rec.mapStatus = loc.status === 'ok' ? 'mapped' : loc.status;
    return rec;
  });
}

export function reviewOverdue(rec, days = 60) {
  return !rec.reviewed || daysBetween(rec.reviewed, NOW) > days;
}

export function metricsFor(records) {
  const sum = (k) => Math.round(records.reduce((s, r) => s + (typeof r[k] === 'number' ? r[k] : 0), 0) * 100) / 100;
  const stage = Object.fromEntries(STAGES.map((s) => [s, records.filter((r) => r.stage === s).length]));
  const health = Object.fromEntries(HEALTH.map((h) => [h, records.filter((r) => r.health === h).length]));
  const cost = sum('cost'), secured = sum('secured');
  return {
    projects: records.length, stage, health,
    acres: sum('acres'), shoreline: sum('shoreline'), cost, secured, gap: Math.round((cost - secured) * 100) / 100,
    overdue: records.filter((r) => reviewOverdue(r)).length,
    mapped: records.filter((r) => r.mapStatus === 'mapped').length,
    heldBack: records.filter((r) => r.mapStatus !== 'mapped').length,
  };
}

export function buildRollup(stdSheets) {
  const byNode = {};
  const all = [];
  for (const n of NODES) {
    const recs = recordsFromStandard(stdSheets[n.code]);
    byNode[n.code] = metricsFor(recs);
    all.push(...recs);
  }
  return { records: all, byNode, total: metricsFor(all) };
}

export { T as TITLES };
