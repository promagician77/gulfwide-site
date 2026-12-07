// The Gulfwide Dashboard as a build spec, and rules from Smartsheet's documentation that the
// spec must pass before anyone builds it. Each planted mistake must be caught by its own rule.
import { NODES } from './standard.mjs';

// Content sources Smartsheet's help pages list for the web content widget (checked 2026-12).
export const EMBED_PROVIDERS = [
  ['Smartsheet forms and published items', ['app.smartsheet.com', 'publish.smartsheet.com']],
  ['Tableau', ['online.tableau.com', 'public.tableau.com']], ['Power BI', ['app.powerbi.com']],
  ['YouTube', ['youtube.com', 'www.youtube.com']], ['Vimeo', ['player.vimeo.com', 'vimeo.com']],
  ['Google Docs, Slides, Sheets, Calendar, Looker Studio', ['docs.google.com', 'calendar.google.com', 'lookerstudio.google.com']],
  ['Google Maps', ['www.google.com/maps', 'maps.google.com']], ['Bing Maps', ['www.bing.com/maps']],
  ['Microsoft Office', ['onedrive.live.com', 'sharepoint.com']], ['Loom', ['www.loom.com']],
  ['Lucid', ['lucid.app']], ['Domo', ['domo.com']], ['Mapsly', ['mapsly.com']],
];

export function embedProvider(url) {
  const u = new URL(url);
  const hostPath = u.host + u.pathname;
  for (const [name, hosts] of EMBED_PROVIDERS) if (hosts.some((h) => hostPath.startsWith(h) || u.host.endsWith('.' + h) || u.host === h)) return name;
  return null;
}

export const LIVE_MAP_URL = 'https://www.arcgis.com/apps/mapviewer/index.html?webmap=GULFWIDE_WEBMAP_ID';

export function dashboardSpec() {
  return {
    name: 'Gulfwide Dashboard', published: false,
    audiences: ['Program team', 'Node leads', 'Partners and funders'],
    widgets: [
      { id: 'title', type: 'title', label: 'Gulfwide nature-based solutions' },
      ...[['Projects', 'Projects'], ['Acres', 'Acres'], ['Shoreline', 'Shoreline (ft)'], ['Funding secured', 'Funding Secured'], ['Funding gap', 'Funding Gap']]
        .map(([label, col]) => ({ id: `metric-${col}`, type: 'metric', label, source: { kind: 'sheet', name: 'Gulfwide Metrics', cell: `Gulfwide / ${col}` }, creator: 'Program manager' })),
      { id: 'chart-stage', type: 'chart', label: 'Projects by stage and node', source: { kind: 'sheet', name: 'Gulfwide Metrics', range: 'Node rows x five stage columns' }, creator: 'Program manager' },
      { id: 'report-attention', type: 'report', label: 'Needs attention or stalled', source: { kind: 'report', name: 'Needs attention', columns: ['Project Name', 'Node', 'Stage', 'Health', 'Node Lead', 'Last Reviewed'] }, viewerMode: 'lastEditor', creator: 'Program manager' },
      { id: 'report-check', type: 'report', label: 'Data check: not on the map or review overdue', source: { kind: 'report', name: 'Data check', columns: ['Project Name', 'Node', 'Latitude', 'Longitude', 'Last Reviewed'] }, viewerMode: 'lastEditor', creator: 'Program manager' },
      { id: 'image-map', type: 'image', label: 'Map snapshot (refreshed after each sync)' },
      { id: 'shortcut-map', type: 'shortcut', label: 'Open the live Gulfwide map', url: LIVE_MAP_URL },
      { id: 'shortcut-nodes', type: 'shortcut', label: 'Node sheets', items: NODES.map((n) => `${n.name} node projects`) },
      { id: 'text-how', type: 'richtext', label: 'How to update your node in five minutes' },
    ],
    metricsSheetRefs: NODES.length * 8,
    reportColumnsFoundIn: 5,
  };
}

const PERMS = { 'Program manager': { 'sheet:Gulfwide Metrics': 'Owner', 'report:Gulfwide': 'Owner', 'report:Needs attention': 'Owner', 'report:Data check': 'Owner' }, 'Node lead': { 'report:Needs attention': 'Viewer' } };
const atLeast = (have, need) => ['Viewer', 'Commenter', 'Editor', 'Admin', 'Owner'].indexOf(have) >= ['Viewer', 'Commenter', 'Editor', 'Admin', 'Owner'].indexOf(need);

export const RULES = [
  { id: 'embed-domain', label: 'A web content widget only embeds a listed provider', test: (s) => s.widgets.filter((w) => w.type === 'webcontent' && !embedProvider(w.url)).map((w) => `${w.label}: ${new URL(w.url).host} is not on Smartsheet's list`) },
  { id: 'viewer-mode', label: 'Report widgets use "Last Widget Editor" when viewers lack node-sheet access', test: (s) => s.widgets.filter((w) => w.type === 'report' && w.viewerMode !== 'lastEditor' && !s.published).map((w) => `${w.label}: partners are not shared to node sheets, so they would see nothing`) },
  { id: 'published-own', label: 'A published dashboard has no "Their own perspective" report widget', test: (s) => (s.published ? s.widgets.filter((w) => w.type === 'report' && w.viewerMode === 'own').map((w) => `${w.label}: blank when published`) : []) },
  { id: 'metric-source', label: 'Metric widgets read cells from a sheet', test: (s) => s.widgets.filter((w) => w.type === 'metric' && w.source.kind !== 'sheet').map((w) => `${w.label}: source is a ${w.source.kind}`) },
  { id: 'creator-rights', label: 'Widget creators hold the rights the widget needs', test: (s) => s.widgets.filter((w) => (w.type === 'metric' || w.type === 'chart' || w.type === 'report') && w.source).filter((w) => {
      const need = w.type === 'report' ? 'Admin' : 'Editor';
      const have = (PERMS[w.creator] || {})[`${w.source.kind}:${w.source.name}`] || 'Viewer';
      return !atLeast(have, need);
    }).map((w) => `${w.label}: ${w.creator} needs ${w.type === 'report' ? 'Admin on the report' : 'Editor on the source'}`) },
  { id: 'xsheet-refs', label: 'The metrics sheet stays within 100 cross-sheet references', test: (s) => (s.metricsSheetRefs > 100 ? [`${s.metricsSheetRefs} references; the limit is 100`] : []) },
  { id: 'report-columns', label: 'Columns used in report widgets are one column across all five sheets', test: (s) => (s.reportColumnsFoundIn < 5 ? [`a report column is found in ${s.reportColumnsFoundIn} of 5 sheets; the rest show as a second column`] : []) },
];

export function lint(spec) {
  return RULES.map((r) => ({ id: r.id, label: r.label, problems: r.test(spec) }));
}

// One planted mistake per rule.
export const PLANTED = [
  { rule: 'embed-domain', label: 'ArcGIS web map pasted into a web content widget', mutate: (s) => { s.widgets.push({ id: 'web-map', type: 'webcontent', label: 'Gulfwide map', url: 'https://www.arcgis.com/apps/instant/basic/index.html?appid=GULFWIDE' }); } },
  { rule: 'viewer-mode', label: 'Needs-attention widget left on "Their own perspective"', mutate: (s) => { s.widgets.find((w) => w.id === 'report-attention').viewerMode = 'own'; } },
  { rule: 'published-own', label: 'Dashboard published with an own-perspective widget', mutate: (s) => { s.published = true; s.widgets.find((w) => w.id === 'report-check').viewerMode = 'own'; } },
  { rule: 'metric-source', label: 'Projects metric pointed at a report', mutate: (s) => { s.widgets.find((w) => w.id === 'metric-Projects').source = { kind: 'report', name: 'Gulfwide' }; } },
  { rule: 'creator-rights', label: 'Report widget added by a node lead with Viewer rights', mutate: (s) => { s.widgets.find((w) => w.id === 'report-attention').creator = 'Node lead'; } },
  { rule: 'xsheet-refs', label: 'Metrics sheet grown to 13 nodes at 8 references each', mutate: (s) => { s.metricsSheetRefs = 13 * 8; } },
  { rule: 'report-columns', label: 'One node renamed "Stage" to "Phase"', mutate: (s) => { s.reportColumnsFoundIn = 4; } },
];

export function plantedResults() {
  return PLANTED.map((p) => {
    const s = dashboardSpec();
    p.mutate(s);
    const res = lint(s);
    const fired = res.filter((r) => r.problems.length).map((r) => r.id);
    return { label: p.label, rule: p.rule, fired, caughtByOwnRuleOnly: fired.length === 1 && fired[0] === p.rule, problem: (res.find((r) => r.id === p.rule) || {}).problems?.[0] || null };
  });
}

// Workflows set up on each node sheet (same three on all five).
export const WORKFLOWS = [
  { name: 'Review reminder', trigger: 'Every Monday at 8:00', condition: 'Review Due is checked (Last Reviewed blank or older than 60 days)', action: 'Alert the Node Lead with the rows to review' },
  { name: 'Health alert', trigger: 'When rows change', condition: 'Health changes to Needs attention or Stalled', action: 'Alert the program manager' },
  { name: 'Completion figures', trigger: 'When rows change', condition: 'Stage changes to Complete', action: 'Update request to the Node Lead for Acres, Shoreline (ft) and Est. Completion' },
];
