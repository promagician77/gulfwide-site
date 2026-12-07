import { classifyLocation } from '../engine/geo.mjs';
import { nodeByCode, STAGES } from '../engine/standard.mjs';
import { reportColumnChoices } from '../engine/rollup.mjs';
import { checkSchema } from '../engine/syncplan.mjs';
import { dashboardSpec, lint, PLANTED } from '../engine/dashlint.mjs';

const [D, GUIDE] = await Promise.all([fetch('data/program.json').then((r) => r.json()), fetch('data/guide.md').then((r) => r.text())]);

// ---------- helpers ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v);
  for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const int = (x) => Number(x).toLocaleString('en-US', { maximumFractionDigits: 0 });
const dec1 = (x) => Number(x).toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const money = (x) => (x === null || x === undefined ? '' : x >= 1e6 ? `$${(x / 1e6).toFixed(1)}M` : `$${int(Math.round(x / 1000))}K`);
const moneyFull = (x) => (x === null || x === undefined ? '' : '$' + int(x));
const date = (iso) => (iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
const stageN = (st) => STAGES.indexOf(st) + 1;
const nodeName = (code) => D.nodes.find((n) => n.code === code).name;
const live = (msg) => { document.getElementById('live').textContent = msg; };
const table = (heads, rows, opts = {}) => h('table', { class: opts.class },
  opts.caption ? h('caption', { class: 'sr' }, opts.caption) : null,
  h('thead', {}, h('tr', {}, heads.map((x) => (typeof x === 'string' ? h('th', { scope: 'col' }, x) : h('th', { scope: 'col', class: x.class }, x.t))))),
  h('tbody', {}, rows));
const scroller = (label, child, cls = 'scroll') => h('div', { class: cls, tabindex: '0', role: 'region', 'aria-label': label }, child);

function healthBadge(health) {
  const shapes = {
    'On track': s('circle', { cx: 6, cy: 6, r: 5, fill: 'var(--good)' }),
    'Needs attention': s('path', { d: 'M6 1 L11 11 L1 11 Z', fill: 'var(--warn)', stroke: 'var(--ink)', 'stroke-width': 0.6 }),
    Stalled: s('rect', { x: 1, y: 1, width: 10, height: 10, fill: 'var(--crit)' }),
  };
  return h('span', { class: 'health' }, s('svg', { width: 12, height: 12, viewBox: '0 0 12 12', 'aria-hidden': 'true' }, shapes[health]), health);
}

const tip = document.getElementById('tip');
function showTip(lines, x, y) {
  tip.replaceChildren(...lines.map((l, i) => (i === 0 ? h('strong', {}, l) : h('div', {}, l))));
  tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let left = x + 14, top = y + 14;
  if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
  if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
  tip.style.left = Math.max(8, left) + 'px';
  tip.style.top = Math.max(8, top) + 'px';
}
const hideTip = () => { tip.hidden = true; };
function tipOn(el, linesFn) {
  el.addEventListener('pointermove', (e) => showTip(linesFn(), e.clientX, e.clientY));
  el.addEventListener('pointerleave', hideTip);
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); showTip(linesFn(), r.left + r.width / 2, r.bottom); });
  el.addEventListener('blur', hideTip);
}

const R = D.records;
const T = D.rollup.total;
const attention = R.filter((r) => r.health !== 'On track').sort((a, b) => (a.health === b.health ? a.node.localeCompare(b.node) || a.id.localeCompare(b.id) : a.health === 'Stalled' ? -1 : 1));
const offMap = R.filter((r) => r.mapStatus !== 'mapped');
const overdue = R.filter((r) => r.overdue);
const dataCheck = R.filter((r) => r.mapStatus !== 'mapped' || r.overdue)
  .sort((a, b) => (a.mapStatus !== 'mapped') !== (b.mapStatus !== 'mapped') ? (a.mapStatus !== 'mapped' ? -1 : 1) : (a.reviewed || '') < (b.reviewed || '') ? -1 : (a.reviewed || '') > (b.reviewed || '') ? 1 : a.id.localeCompare(b.id));

// ---------- map ----------
function drawMap({ width = D.map.width, height = D.map.height, label = 'Map of the five nodes and their projects', interactive = true, small = false } = {}) {
  const svg = s('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label });
  svg.append(s('path', { class: 'm-land', d: D.map.land }), s('path', { class: 'm-border', d: D.map.borders }));
  if (!small) svg.append(s('text', { class: 'm-water', x: D.map.water.x, y: D.map.water.y, 'text-anchor': 'middle' }, 'Gulf'));
  for (const l of D.map.stateLabels) svg.append(s('text', { class: 'm-state', x: l.x, y: l.y, 'text-anchor': 'middle' }, l.t));
  for (const n of D.map.nodes) {
    svg.append(s('path', { class: 'm-node', d: n.path }));
    if (!small) svg.append(s('text', { class: 'm-nodelabel', x: n.cx, y: n.cy, 'text-anchor': 'middle' }, n.name));
  }
  const pts = s('g', {});
  for (const r of R) {
    if (!r.xy) continue;
    if (r.mapStatus === 'mapped') {
      const c = s('circle', { class: `m-pt st-${stageN(r.stage)}`, cx: r.xy[0], cy: r.xy[1], r: small ? 3.2 : 4.4, 'data-node': r.node });
      if (interactive) tipOn(c, () => [r.name, `${r.id} in ${r.node}`, `${r.stage}; ${r.health}`, `${r.type}${r.acres ? `, ${dec1(r.acres)} acres` : ''}`]);
      pts.append(c);
    } else if (!small) {
      const c = s('circle', { class: 'm-held', cx: r.xy[0], cy: r.xy[1], r: 6 });
      if (interactive) tipOn(c, () => [r.name, `${r.id}: held off the map`, 'Point lies outside its node; waiting for the node lead']);
      pts.append(c);
    }
  }
  svg.append(pts);
  return svg;
}
function stageLegend() {
  return h('ul', { class: 'legend', 'aria-label': 'Stage colors' }, STAGES.map((st, i) => h('li', {}, h('span', { class: `sw sw-${i + 1}`, 'aria-hidden': 'true' }), st)));
}

// ---------- tabs ----------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function select(tab, focus = true) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (focus) tab.focus();
  history.replaceState(null, '', '#' + tab.id.slice(2));
  hideTip();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', (e) => {
    const k = e.key;
    let j = null;
    if (k === 'ArrowRight') j = (i + 1) % tabs.length;
    else if (k === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    else if (k === 'Home') j = 0;
    else if (k === 'End') j = tabs.length - 1;
    if (j !== null) { e.preventDefault(); select(tabs[j]); }
  });
});
const goTab = (id) => select(document.getElementById('t-' + id));

// ================= Dashboard =================
function renderDashboard() {
  const p = document.getElementById('p-dashboard');
  const tiles = [
    [int(T.projects), 'Projects', `in ${D.nodes.length} nodes`],
    [int(T.acres), 'Acres', 'restored or protected'],
    [`${dec1(T.shoreline / 5280)} mi`, 'Shoreline treated', `${int(T.shoreline)} ft`],
    [money(T.secured), 'Funding secured', `of ${money(T.cost)} estimated`],
    [money(T.gap), 'Funding gap', `${Math.round((T.gap / T.cost) * 100)}% of estimated cost`],
  ];
  // stacked bars
  const maxN = Math.max(...D.nodes.map((n) => D.rollup.byNode[n.code].projects));
  const bars = h('div', { class: 'bars', role: 'group', 'aria-label': 'Projects by stage and node, bar chart' },
    D.nodes.map((n) => {
      const m = D.rollup.byNode[n.code];
      const track = h('div', { class: 'track' });
      track.style.width = `${(m.projects / maxN) * 100}%`;
      STAGES.forEach((st, i) => {
        const v = m.stage[st];
        if (!v) return;
        const seg = h('span', { class: `seg sw-${i + 1}`, tabindex: '0', role: 'img', 'aria-label': `${n.name}, ${st}: ${v} projects` });
        seg.style.flex = `${v} 0 0`;
        tipOn(seg, () => [`${n.name}: ${st}`, `${v} of ${m.projects} projects`]);
        track.append(seg);
      });
      return h('div', { class: 'row' }, h('span', {}, n.name), track, h('span', { class: 'tot' }, m.projects));
    }));
  const chartTable = table(['Node', ...STAGES.map((st) => ({ t: st, class: 'num' })), { t: 'Total', class: 'num' }],
    D.nodes.map((n) => { const m = D.rollup.byNode[n.code]; return h('tr', {}, h('th', { scope: 'row' }, n.name), STAGES.map((st) => h('td', { class: 'num' }, m.stage[st])), h('td', { class: 'num' }, m.projects)); }),
    { caption: 'Projects by stage and node' });
  const tableWrap = h('div', { class: 'scrollx', hidden: true }, chartTable);
  const toggle = h('button', { class: 'plain', type: 'button', 'aria-expanded': 'false', onclick: () => {
    const show = tableWrap.hidden;
    tableWrap.hidden = !show; bars.hidden = show;
    toggle.setAttribute('aria-expanded', String(show));
    toggle.textContent = show ? 'Show as chart' : 'Show as table';
  } }, 'Show as table');

  const attRows = attention.map((r) => h('tr', {}, h('td', {}, r.name, h('div', { class: 'note mono' }, r.id)), h('td', {}, r.node), h('td', {}, r.stage), h('td', {}, healthBadge(r.health)), h('td', {}, date(r.reviewed))));
  const checkRows = dataCheck.map((r) => h('tr', {}, h('td', {}, r.name, h('div', { class: 'note mono' }, r.id)), h('td', {}, r.node),
    h('td', {}, [r.mapStatus === 'no-location' ? 'No coordinates: not on the map' : r.mapStatus !== 'mapped' ? 'Point outside the node: not on the map' : null,
      r.overdue ? (r.reviewed ? `Last reviewed ${date(r.reviewed)}` : 'Never reviewed') : null].filter(Boolean).join('. '))));
  const never = overdue.filter((r) => !r.reviewed).length;

  // build rules with planted mistakes
  const ruleList = h('ul', { class: 'checks', id: 'rule-results' });
  const boxes = PLANTED.map((pm, i) => h('label', { class: 'plantopt' }, h('input', { type: 'checkbox', 'data-i': i, onchange: runLint }), ' ', pm.label));
  function runLint() {
    const spec = dashboardSpec();
    const chosen = boxes.map((b) => b.querySelector('input')).filter((x) => x.checked).map((x) => PLANTED[Number(x.dataset.i)]);
    for (const pm of chosen) pm.mutate(spec);
    const res = lint(spec);
    ruleList.replaceChildren(...res.map((r) => h('li', { class: r.problems.length ? 'fired' : '' }, r.label, r.problems.length ? h('div', { class: 'd' }, r.problems.join('; ')) : null)));
    const fired = res.filter((r) => r.problems.length).length;
    live(fired ? `${fired} rule${fired > 1 ? 's' : ''} fired` : 'All rules pass');
  }

  p.replaceChildren(
    h('h2', {}, 'The Gulfwide Dashboard'),
    h('p', { class: 'intro' }, `The dashboard as it would be built in Smartsheet. Five metric widgets and the chart read the Gulfwide Metrics sheet; two report widgets read reports over the five node sheets. The map is a snapshot plus a link to the live ArcGIS map, because Smartsheet's web content widget does not list ArcGIS Online (Map tab).`),
    h('div', { class: 'tiles' }, tiles.map(([v, l, sub]) => h('div', { class: 'tile' }, h('div', { class: 'v' }, v), h('div', { class: 'l' }, l), h('div', { class: 's' }, sub)))),
    h('div', { class: 'grid cols-2' },
      h('div', { class: 'widget' }, h('h3', {}, 'Projects by stage and node'), h('p', { class: 'wsrc' }, 'Chart widget. Source: Gulfwide Metrics sheet, five stage columns.'), stageLegend(), bars, tableWrap, h('div', { class: 'btnrow' }, toggle)),
      h('div', { class: 'widget' }, h('h3', {}, 'Where the projects are'), h('p', { class: 'wsrc' }, 'Image widget refreshed after each sync, plus a shortcut to the live ArcGIS web map.'),
        h('div', { class: 'mapwrap' }, drawMap({ small: true, interactive: false, label: `Snapshot: ${D.rollup.total.mapped} projects mapped across five nodes` })),
        h('p', { class: 'note' }, `${T.mapped} of ${T.projects} projects on the map. ${T.heldBack} held back until a node lead fixes them.`),
        h('div', { class: 'btnrow' }, h('button', { class: 'plain', type: 'button', onclick: () => goTab('map') }, 'Open the map tab')))),
    h('div', { class: 'grid cols-2e' },
      h('div', { class: 'widget' }, h('h3', {}, `Needs attention or stalled (${attention.length})`), h('p', { class: 'wsrc' }, 'Report widget, viewer mode "Last Widget Editor": partners see these rows without access to the node sheets.'),
        scroller('Projects needing attention', table(['Project', 'Node', 'Stage', 'Health', 'Reviewed'], attRows, { caption: 'Projects needing attention or stalled' }))),
      h('div', { class: 'widget' }, h('h3', {}, 'Data check'), h('p', { class: 'wsrc' }, `Report widget, ${dataCheck.length} rows: ${offMap.length} off the map; ${overdue.length} reviews due (${overdue.length - never} older than 60 days, ${never} never done).`),
        scroller('Data check rows', table(['Project', 'Node', 'Why it is here'], checkRows, { caption: 'Data check' })))),
    h('div', { class: 'widget', id: 'build-rules' }, h('h3', {}, 'Build rules for this dashboard'),
      h('p', { class: 'intro' }, `${D.dashboard.rules.length} rules from Smartsheet's documentation, run against the dashboard's build spec before anyone builds it. Tick a common mistake to see which rule catches it.`),
      h('div', { class: 'grid cols-2e' }, h('fieldset', { class: 'plants' }, h('legend', {}, 'Plant a mistake'), boxes.map((b) => h('div', {}, b))), ruleList)),
  );
  runLint();
}

// ================= Assessment =================
function actionText(a) {
  switch (a.kind) {
    case 'rename': return `Rename to "${a.to}"`;
    case 'retype': return `Change type: ${a.from} to ${a.to}`;
    case 'vocab': return `Map ${a.spellings} spellings to ${a.into} standard values`;
    case 'convert': return `Convert ${a.what}`;
    default: return a.kind;
  }
}
function renderAssess() {
  const p = document.getElementById('p-assess');
  const cellText = { asis: 'as is', change: 'change', missing: 'add' };
  const grid = table(['Standard field', ...D.nodes.map((n) => ({ t: n.name, class: 'num' }))],
    [...D.fieldGrid.map((g) => h('tr', {}, h('th', { scope: 'row' }, g.title), D.nodes.map((n) => h('td', { class: `c c-${g.cells[n.code]}` }, cellText[g.cells[n.code]])))),
      h('tr', {}, h('th', { scope: 'row' }, 'As is'), D.nodes.map((n) => h('td', { class: 'c' }, `${D.assessments[n.code].summary.asIs} of 19`)))],
    { class: 'grid-fields', caption: 'Standard fields by node: as is, change or add' });
  const detail = h('div', { id: 'node-detail' });
  const btns = D.nodes.map((n) => h('button', { class: 'seg', type: 'button', 'aria-pressed': 'false', 'data-code': n.code, onclick: () => show(n.code) }, n.name));
  function show(code) {
    for (const b of btns) b.setAttribute('aria-pressed', b.dataset.code === code ? 'true' : 'false');
    const a = D.assessments[code];
    const sm = a.summary;
    const colRows = [
      ...a.columns.map((c) => h('tr', {}, h('td', {}, c.title), h('td', {}, c.typeLabel + (c.symbol ? ` (${c.symbol} symbols)` : '')), h('td', { class: 'num' }, `${c.filled} of ${c.rows}`), h('td', {}, c.standard),
        h('td', {}, c.actions.length ? h('ul', { class: 'steps-mini' }, c.actions.map((x) => h('li', {}, actionText(x)))) : 'Keep as is'))),
      a.splitFrom ? h('tr', {}, h('td', {}, a.splitFrom.title), h('td', {}, 'Text/Number'), h('td', { class: 'num' }, `${a.splitFrom.filled} of ${a.rows}`), h('td', {}, 'Latitude and Longitude'), h('td', {}, 'Split into two number columns')) : null,
      ...a.missing.map((m) => h('tr', {}, h('td', { class: 'note' }, 'not in the sheet'), h('td', {}, ''), h('td', {}, ''), h('td', {}, m), h('td', {}, 'Add'))),
      ...a.extras.map((e) => h('tr', {}, h('td', {}, e.title), h('td', {}, e.type === 'PICKLIST' ? 'Dropdown (single)' : e.type === 'DATE' ? 'Date' : e.type), h('td', { class: 'num' }, `${e.filled} of ${a.rows}`), h('td', { class: 'note' }, 'node column'), h('td', {}, 'Kept on the node sheet, left out of the roll-up'))),
    ];
    detail.replaceChildren(
      h('h3', {}, a.sheetName),
      h('p', {}, `${a.rows} rows and ${a.columnsInSheet} columns. ${sm.asIs} of 19 standard fields are right as they are, ${sm.present - sm.asIs} need a change, ${sm.missing} ${sm.missing === 1 ? 'is' : 'are'} missing. ${a.steps.length} steps in the change list, ${sm.personSteps} of them need the node lead.`),
      h('h4', {}, 'Columns'),
      scroller(`Columns in ${a.sheetName}`, table(['Column in the sheet', 'Type', 'Filled', 'Becomes', 'Change'], colRows, { caption: `Columns in ${a.sheetName}` }), 'scrollx'),
      h('h4', {}, 'Rows that need a look'),
      a.kinds.length ? scroller('Rows that need a look', table(['Problem', { t: 'Rows', class: 'num' }, 'Handled by', 'What happens'], a.kinds.map((k) => h('tr', {}, h('td', {}, k.label), h('td', { class: 'num' }, k.count), h('td', {}, k.fix === 'confirm' ? 'Fixed in the build; node lead confirms' : 'Node lead'), h('td', {}, k.action))), { caption: 'Rows that need a look' }), 'scrollx') : h('p', {}, 'None.'),
      h('h4', {}, 'Change list'),
      h('ol', { class: 'steps' }, a.steps.map((st) => h('li', {}, st.text, st.cells ? ` (${int(st.cells)} cells)` : '', h('span', { class: `who${st.auto ? '' : ' person'}` }, st.auto ? 'build' : 'node lead')))),
      a.log.length ? h('div', {}, h('h4', {}, 'Fixed in the build, for the node lead to confirm'), h('ul', {}, a.log.map((l) => h('li', {}, l.text)))) : null,
    );
  }
  p.replaceChildren(
    h('h2', {}, 'Assessment of the five node sheets'),
    h('p', { class: 'intro' }, 'Each node sheet grew its own way. The assessment reads every sheet through the Smartsheet API, matches each column to the 19 standard fields, and previews every conversion before anything changes. Renames keep the column and its history, and each node keeps its own extra columns.'),
    h('p', { class: 'callout' }, `The sheets are read with level=2. Without it, the API returns multi-select columns as plain Text/Number: here ${D.assessTest.misread} of ${D.assessTest.multiCols} multi-select columns would be misread, and the change list would ask for the wrong type.`),
    h('h3', {}, 'Standard fields by node'),
    h('div', { class: 'keyrow' }, h('span', { class: 'k-asis' }, 'as is'), h('span', { class: 'k-change' }, 'needs a change'), h('span', { class: 'k-missing' }, 'missing, to add')),
    scroller('Standard fields by node', grid, 'scrollx'),
    h('p', { class: 'note' }, `Planted in the fictional sheets: ${D.assessTest.planted} row-level problems. Found: ${D.assessTest.found} of ${D.assessTest.planted}, plus ${D.assessTest.unplanted} I did not plant: "$1.2M"-style budgets rounded below the money already secured.`),
    h('h3', {}, 'Node detail'),
    h('div', { class: 'btnrow', role: 'group', 'aria-label': 'Pick a node' }, btns),
    detail,
  );
  show('PER');
}

// ================= Standard fields =================
function renderFields() {
  const p = document.getElementById('p-fields');
  const dict = table(['Column', 'Type', 'Values', 'Required', 'What goes in it'],
    D.standard.map((f) => h('tr', {}, h('td', {}, h('strong', {}, f.title)), h('td', {}, f.typeLabel), h('td', {}, f.options ? f.options.join(', ') : ''), h('td', {}, f.required ? 'yes' : ''), h('td', {}, f.help))),
    { caption: 'Standard fields' });
  const b = D.merge.before, a = D.merge.after;
  const typeLabel = (t) => ({ PICKLIST: 'Dropdown (single)', MULTI_PICKLIST: 'Dropdown (multi)', TEXT_NUMBER: 'Text/Number', DATE: 'Date', CONTACT_LIST: 'Contact list' }[t] || t);
  // simulator
  const nodeSel = h('select', { id: 'sim-node' }, D.nodes.map((n) => h('option', { value: n.code }, n.name)));
  const colSel = h('select', { id: 'sim-col' }, D.standard.filter((f) => f.key !== 'name').map((f) => h('option', { value: f.title }, f.title)));
  const actSel = h('select', { id: 'sim-act' }, h('option', { value: 'rename' }, 'Rename it to'), h('option', { value: 'retype' }, 'Change its type to'));
  const nameIn = h('input', { id: 'sim-name', type: 'text', value: 'Phase' });
  const typeSel = h('select', { id: 'sim-type' }, ['TEXT_NUMBER', 'PICKLIST', 'MULTI_PICKLIST', 'DATE'].map((t) => h('option', { value: t }, typeLabel(t))));
  const nameLab = h('label', {}, 'New name', nameIn), typeLab = h('label', { hidden: true }, 'New type', typeSel);
  actSel.addEventListener('change', () => { nameLab.hidden = actSel.value !== 'rename'; typeLab.hidden = actSel.value !== 'retype'; });
  colSel.value = 'Stage'; nodeSel.value = 'PER'; typeSel.value = 'TEXT_NUMBER';
  const out = h('div', { class: 'result', id: 'sim-out', 'aria-live': 'polite' });
  function run() {
    const code = nodeSel.value, title = colSel.value;
    const sheets = D.nodes.map((n) => ({ name: n.sheetName, columns: D.stdColumns[n.code].map((c) => ({ ...c })) }));
    const target = sheets[D.nodes.findIndex((n) => n.code === code)];
    const col = target.columns.find((c) => c.title === title);
    if (actSel.value === 'rename') { const v = nameIn.value.trim(); if (!v) { out.textContent = 'Type a new name first.'; return; } col.title = v; }
    else col.type = typeSel.value;
    const choices = reportColumnChoices(sheets);
    const byTitle = {};
    for (const c of choices) (byTitle[c.title] = byTitle[c.title] || []).push(c);
    const affected = choices.filter((c) => c.title === col.title || c.title === title);
    const guard = checkSchema({ columns: target.columns });
    const changed = guard.length > 0;
    out.replaceChildren(
      h('p', {}, h('strong', {}, `Gulfwide report: ${choices.length} columns to pick from`), changed ? ` instead of ${a.choices}. ` : '. ', changed ? affected.map((c) => `"${c.title}" (${typeLabel(c.type)}) is in ${c.sheets.length} sheet${c.sheets.length > 1 ? 's' : ''}`).join('; ') + '.' : 'Nothing splits.'),
      h('p', {}, h('strong', {}, 'Map sync: '), changed ? `stops for ${nodeName(code)} and says why: ${guard.map((g) => g.text).join('; ')}. The node's points stay on the map, unchanged. The other four nodes still update.` : 'runs as usual.'),
      changed ? h('p', {}, h('strong', {}, 'Fix: '), actSel.value === 'rename' ? `rename it back to "${title}". The next sync catches up.` : `set the type back to ${typeLabel(D.standard.find((f) => f.title === title).type)}.`) : null,
    );
  }
  p.replaceChildren(
    h('h2', {}, 'One set of standard fields'),
    h('p', { class: 'intro' }, 'Nineteen columns every node sheet carries, with exactly the same name and type. Dropdowns hold the same values in every node. A node can add its own columns after these; they stay on its sheet.'),
    scroller('Standard fields', dict, 'scrollx'),
    h('h3', {}, 'Why the names and the types must match'),
    h('p', { class: 'intro' }, "Smartsheet's report builder offers one column for each unique column name plus column type across the source sheets. Two \"Stage\" columns of different types become two report columns, and a filter or chart on one of them misses the rows held in the other."),
    h('div', { class: 'grid cols-2e' },
      h('div', { class: 'widget' }, h('h4', {}, 'As the five sheets stand'), h('div', { class: 'tile' }, h('div', { class: 'v' }, b.choices), h('div', { class: 'l' }, 'columns offered in a Gulfwide report'), h('div', { class: 's' }, `${b.singleSheet} of them exist in one sheet only`)),
        h('ul', {}, b.split.map((sp) => h('li', {}, `"${sp.title}" splits into ${sp.types.length}: `, sp.types.map((t) => `${typeLabel(t.type)} in ${t.sheets} sheet${t.sheets > 1 ? 's' : ''}`).join(', '))))),
      h('div', { class: 'widget' }, h('h4', {}, 'After the change list'), h('div', { class: 'tile' }, h('div', { class: 'v' }, a.choices), h('div', { class: 'l' }, 'columns offered in a Gulfwide report'), h('div', { class: 's' }, `${a.standardInAll} of ${a.standardTotal} standard columns found in all 5 sheets`)),
        h('p', { class: 'note' }, 'The rest: the merged primary column (Project Name) and the two node columns, Priority Tier (Panhandle) and Community Meeting Date (Mississippi Sound).'))),
    h('h3', {}, 'Try it: change one column in one node'),
    h('p', { class: 'intro' }, 'The same code that builds this page checks the result: the report columns, and the guard the map sync runs before it touches the layer.'),
    h('div', { class: 'form' }, h('label', {}, 'Node', nodeSel), h('label', {}, 'Column', colSel), h('label', {}, 'Change', actSel), nameLab, typeLab, h('button', { class: 'seg', type: 'button', id: 'sim-run', onclick: run }, 'Run the checks')),
    out,
  );
  run();
}

// ================= Roll-up =================
function flowDiagram() {
  const box = (x, y, w, hgt, t, sub, alt) => s('g', {}, s('rect', { class: `box${alt ? ' alt' : ''}`, x, y, width: w, height: hgt, rx: 2 }), s('text', { class: 't', x: x + 10, y: y + 20 }, t), sub ? s('text', { class: 's', x: x + 10, y: y + 37 }, sub) : null);
  const ln = (d, alt) => s('path', { class: `ln${alt ? ' alt' : ''}`, d });
  const svg = s('svg', { class: 'flow', viewBox: '0 0 980 300', role: 'img', 'aria-label': 'Five node sheets feed a Gulfwide report, a metrics sheet and the map sync. The report and the metrics sheet feed the dashboard. The sync feeds the ArcGIS layer and web map, which the dashboard links to.' },
    s('defs', {}, s('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0 L10 5 L0 10 z' }))));
  D.nodes.forEach((n, i) => svg.append(box(10, 12 + i * 56, 190, 44, `${n.name}`, 'node sheet, node lead edits')));
  svg.append(box(300, 20, 210, 50, 'Gulfwide report', 'row report over 5 sheets'));
  svg.append(box(300, 110, 210, 50, 'Gulfwide Metrics sheet', `${D.metrics.refs} of 100 cross-sheet refs`));
  svg.append(box(300, 212, 210, 50, 'Map sync', 'reads only; hourly', true));
  svg.append(box(610, 60, 170, 60, 'Gulfwide Dashboard', 'metrics, chart, 2 reports'));
  svg.append(box(610, 212, 170, 50, 'ArcGIS feature layer', 'hosted, upsert by ID', true));
  svg.append(box(840, 212, 130, 50, 'Web map', 'popups link to rows', true));
  for (let i = 0; i < 5; i++) {
    const y = 34 + i * 56;
    svg.append(ln(`M200 ${y} C 250 ${y}, 250 45, 298 45`), ln(`M200 ${y} C 250 ${y}, 250 135, 298 135`), ln(`M200 ${y} C 250 ${y}, 250 237, 298 237`, true));
  }
  svg.append(ln('M510 45 C 560 45, 560 80, 608 80'), ln('M510 135 C 560 135, 560 100, 608 100'), ln('M510 237 L 608 237', true), ln('M780 237 L 838 237', true), ln('M905 210 C 905 150, 840 100, 782 95', true));
  return svg;
}
function renderRollup() {
  const p = document.getElementById('p-rollup');
  const M = D.metrics;
  const fmtCell = (col, v) => (['Estimated Cost', 'Funding Secured', 'Funding Gap'].includes(col) ? money(v) : col === 'Acres' ? int(v) : int(v));
  const formulaBox = h('div', { class: 'formula', id: 'formula-box', 'aria-live': 'polite' });
  const pick = (row, col) => { formulaBox.replaceChildren(h('div', {}, `${row.label} / ${col}`), h('div', {}, row.formulas[col]), h('div', {}, `= ${col.includes('Cost') || col.includes('Funding') ? moneyFull(row.values[col]) : int(row.values[col])}`)); };
  const mt = table(['Node', ...M.columns.map((c) => ({ t: c, class: 'num' }))],
    M.rows.map((row) => h('tr', {}, h('th', { scope: 'row' }, row.label), M.columns.map((c) => h('td', { class: 'num pick', tabindex: '0', 'aria-label': `${row.label}, ${c}: ${fmtCell(c, row.values[c])}. Show formula`, onclick: () => pick(row, c), onfocus: () => pick(row, c) }, fmtCell(c, row.values[c]))))),
    { class: 'cellpick', caption: 'Gulfwide Metrics sheet' });
  const A = D.audit, RL = D.rollup;
  const agreeRows = [
    ['Projects', RL.total.projects, M.rows[5].values.Projects, A.total.projects, int],
    ['Acres', RL.total.acres, M.rows[5].values.Acres, A.total.acres, (x) => dec1(x)],
    ['Shoreline (ft)', RL.total.shoreline, M.rows[5].values['Shoreline (ft)'], A.total.shoreline, int],
    ['Estimated cost', RL.total.cost, M.rows[5].values['Estimated Cost'], A.total.cost, moneyFull],
    ['Funding secured', RL.total.secured, M.rows[5].values['Funding Secured'], A.total.secured, moneyFull],
    ...STAGES.map((st) => [`Stage: ${st}`, RL.total.stage[st], M.rows[5].values[st], A.total.stage[st], int]),
  ].map(([label, r, f, a, fmt]) => h('tr', {}, h('th', { scope: 'row' }, label), h('td', { class: 'num' }, fmt(f)), h('td', { class: 'num' }, fmt(r)), h('td', { class: 'num' }, fmt(a)), h('td', {}, f === r && r === a ? 'agree' : 'DIFFER')));
  const reports = [
    ['Gulfwide (all projects)', '5 node sheets', 'none; grouped by Node', '19 standard columns', R.length],
    ['Needs attention', '5 node sheets', 'Health is Needs attention or Stalled', 'Project, Node, Stage, Health, Node Lead, Last Reviewed', attention.length],
    ['Data check', '5 node sheets', 'Review Due is checked, or Latitude is blank, or point outside the node', 'Project, Node, Latitude, Longitude, Last Reviewed', dataCheck.length],
  ];
  p.replaceChildren(
    h('h2', {}, 'The consolidated structure'),
    h('p', { class: 'intro' }, 'Nothing is merged into one big sheet. Each node keeps its own sheet and its own sharing. Three things read the five sheets: a report, a metrics sheet, and the map sync. Node leads keep editing where they edit today.'),
    h('div', { class: 'widget' }, flowDiagram()),
    h('h3', {}, 'Gulfwide Metrics sheet'),
    h('p', { class: 'intro' }, `Every cell is a formula over cross-sheet references to the node sheets: 8 references per node, ${M.refs} of the 100 a sheet allows, ${int(M.inbound)} referenced cells of the 100,000 allowed. Select a cell to see its formula. The values were computed by evaluating these exact formulas.`),
    scroller('Gulfwide Metrics sheet', mt, 'scrollx'),
    formulaBox,
    h('h3', {}, 'Three counts that must agree'),
    h('p', { class: 'intro' }, 'The metrics formulas, the roll-up, and a separate recount read straight from the five raw sheets with its own rules. If the change list lost or changed a value, these would differ.'),
    scroller('Agreement table', table(['Gulfwide total', { t: 'Formulas', class: 'num' }, { t: 'Roll-up', class: 'num' }, { t: 'Recount from raw sheets', class: 'num' }, 'Result'], agreeRows, { caption: 'Three-way agreement' }), 'scrollx'),
    h('h3', {}, 'Reports'),
    scroller('Reports', table(['Report', 'Source', 'Filter', 'Columns', { t: 'Rows today', class: 'num' }], reports.map((r) => h('tr', {}, r.map((v, i) => h('td', { class: i === 4 ? 'num' : null }, v)))), { caption: 'Reports' }), 'scrollx'),
  );
  pick(M.rows[5], 'Projects');
}

// ================= Map =================
function renderMap() {
  const p = document.getElementById('p-map');
  const wrap = h('div', { class: 'mapwrap' });
  const svg = drawMap();
  wrap.append(svg);
  const W = D.map.width, H = D.map.height;
  const listBody = h('tbody', {});
  const listCap = h('p', { class: 'note', id: 'map-list-cap' });
  function zoom(code) {
    let vb = [0, 0, W, H];
    if (code) {
      const n = D.map.nodes.find((x) => x.code === code);
      const [x, y, w, hh] = n.box;
      const pad = 30, aspect = W / H;
      let bw = w + pad * 2, bh = hh + pad * 2;
      if (bw / bh > aspect) bh = bw / aspect; else bw = bh * aspect;
      vb = [x + w / 2 - bw / 2, y + hh / 2 - bh / 2, bw, bh];
    }
    svg.setAttribute('viewBox', vb.map((v) => Math.round(v)).join(' '));
    const k = vb[2] / W;
    svg.querySelectorAll('.m-pt').forEach((c) => c.setAttribute('r', String(4.4 * Math.max(k, 0.35))));
    svg.querySelectorAll('.m-held').forEach((c) => c.setAttribute('r', String(6 * Math.max(k, 0.35))));
    svg.querySelectorAll('.m-nodelabel').forEach((t) => t.setAttribute('font-size', String(15 * Math.max(k, 0.4))));
    svg.querySelectorAll('.m-state, .m-water').forEach((t) => (t.style.display = code ? 'none' : ''));
    for (const b of zbtns) b.setAttribute('aria-pressed', (b.dataset.code || '') === (code || '') ? 'true' : 'false');
    const name = code ? nodeName(code) : null;
    const rows = R.filter((r) => r.mapStatus === 'mapped' && (!name || r.node === name));
    listBody.replaceChildren(...rows.map((r) => h('tr', {}, h('td', { class: 'mono' }, r.id), h('td', {}, r.name), h('td', {}, r.node), h('td', {}, r.stage), h('td', {}, healthBadge(r.health)), h('td', { class: 'num' }, r.lat.toFixed(4)), h('td', { class: 'num' }, r.lon.toFixed(4)))));
    listCap.textContent = `${rows.length} projects on the map${name ? ` in ${name}` : ''}.`;
    live(`Map shows ${name || 'all five nodes'}`);
  }
  const zbtns = [h('button', { class: 'seg', type: 'button', 'data-code': '', onclick: () => zoom(null) }, 'All five nodes'), ...D.nodes.map((n) => h('button', { class: 'seg', type: 'button', 'data-code': n.code, onclick: () => zoom(n.code) }, n.name))];
  // location checker
  const latIn = h('input', { id: 'loc-lat', type: 'text', inputmode: 'decimal', value: '-87.452' });
  const lonIn = h('input', { id: 'loc-lon', type: 'text', inputmode: 'decimal', value: '30.402' });
  const nodeSel = h('select', { id: 'loc-node' }, D.nodes.map((n) => h('option', { value: n.code }, n.name)));
  nodeSel.value = 'PER';
  const locOut = h('div', { class: 'result', id: 'loc-out', 'aria-live': 'polite' });
  const MSG = {
    ok: 'Inside the node. It goes on the map.',
    swapped: 'Latitude and longitude are swapped. The build swaps them back and asks the node lead to confirm.',
    'lon-sign': 'Longitude is missing its minus sign. The build restores it and asks the node lead to confirm.',
    'outside-node': 'A Gulf location, but outside this node. Held off the map until the node lead confirms it.',
    'outside-area': 'Outside the Gulf study area, and no single fix explains it. Held off the map.',
    'no-location': 'Blank or not a number. Listed in the Data check report, not mapped.',
  };
  const checkLoc = () => {
    const num = (v) => (v.trim() === '' ? null : Number(v));
    const res = classifyLocation(num(latIn.value), num(lonIn.value), nodeByCode[nodeSel.value]);
    locOut.replaceChildren(h('strong', {}, MSG[res.status]), res.status !== 'ok' && res.lat !== null && res.lon !== null && (res.status === 'swapped' || res.status === 'lon-sign') ? h('div', {}, `Corrected: ${res.lat}, ${res.lon}`) : null);
  };
  const S = D.sync;
  const fieldsT = table(['Field', 'Type', 'From column'], S.fields.map((f) => h('tr', {}, h('td', { class: 'mono' }, f.name), h('td', {}, f.type.replace('esriFieldType', '')), h('td', {}, f.alias))), { caption: 'Feature layer fields' });
  p.replaceChildren(
    h('h2', {}, 'The map, in ArcGIS Online'),
    h('div', { class: 'callout' },
      h('p', {}, h('strong', {}, 'Why the map is not embedded in the dashboard. '), `Smartsheet's web content widget embeds content from a listed set of providers. Google Maps and Bing Maps are on that list; ArcGIS Online is not. So the live map stays in ArcGIS Online, fed by a sync from the node sheets, and the dashboard carries a snapshot and a shortcut to it.`),
      h('p', {}, 'If the live map must sit inside the dashboard, a listed provider can do it: Mapsly, for example, is on the list and embeds a map that reads the sheets directly. It is a separate paid service, so it is a decision for the first call, not a default.'),
      h('p', { class: 'note' }, 'Source: Smartsheet Help, "Use web content widgets" (approved domains) and "Embed custom content in a dashboard". Checked December 2026. If your account has a custom allow-list, this is the first thing I would confirm.')),
    h('div', { class: 'btnrow', role: 'group', 'aria-label': 'Zoom the map' }, zbtns),
    stageLegend(),
    wrap,
    h('p', { class: 'note' }, `Hover a point for the project. Red rings mark points held off the map. ${D.map.credits}`),
    h('div', { class: 'grid cols-2e' },
      h('div', { class: 'widget' }, h('h3', {}, 'How the sync works'), h('ol', { class: 'steps' },
        h('li', {}, 'Reads the five node sheets with a Smartsheet account that has Viewer access only (API with level=2 and row permalinks).'),
        h('li', {}, 'Checks each sheet still has the 19 standard columns with their types. A sheet that fails stops only its own node; its points stay on the map.'),
        h('li', {}, 'Holds back rows with no coordinates, a point outside the node, or a repeated Project ID, each with a reason.'),
        h('li', {}, 'Compares each project with the layer by Project ID and a row hash, and sends only the adds, updates and deletes, all-or-nothing per batch.'),
        h('li', {}, 'Each map popup links back to the row in Smartsheet. Only people shared to that node sheet can open it.')),
        h('p', { class: 'note' }, 'The script uses the official Smartsheet SDK for Node and Esri\'s ArcGIS REST JS. It is in the kit, with a dry-run mode.')),
      h('div', { class: 'widget' }, h('h3', {}, 'The sync, tested'), h('p', { class: 'wsrc' }, 'Run against local stand-ins that answer the documented Smartsheet and ArcGIS endpoints.'), h('ul', { class: 'checks' }, S.checks.map((c) => h('li', { class: c.pass ? '' : 'fail' }, c.label))))),
    h('h3', {}, `Held back from the map (${S.held.length})`),
    scroller('Held back', table(['Project ID', 'Project', 'Node', 'Reason'], S.held.map((x) => h('tr', {}, h('td', { class: 'mono' }, x.id), h('td', {}, x.name), h('td', {}, x.node), h('td', {}, x.reason))), { caption: 'Held back from the map' }), 'scrollx'),
    h('h3', {}, 'Check a location'),
    h('p', { class: 'intro' }, 'The same check the assessment and the sync use. Try the swapped pair already filled in, or your own.'),
    h('div', { class: 'form' }, h('label', {}, 'Latitude', latIn), h('label', {}, 'Longitude', lonIn), h('label', {}, 'Node', nodeSel), h('button', { class: 'seg', type: 'button', id: 'loc-run', onclick: checkLoc }, 'Check')),
    locOut,
    h('h3', {}, 'Feature layer'),
    h('div', { class: 'grid cols-2e' }, scroller('Feature layer fields', fieldsT), h('div', {}, h('h4', {}, 'One feature as the sync sends it'), h('pre', { tabindex: '0', 'aria-label': 'Sample feature JSON' }, JSON.stringify(S.sampleFeature, null, 2)))),
    h('h3', {}, 'Projects on the map'),
    listCap,
    scroller('Projects on the map', h('table', {}, h('caption', { class: 'sr' }, 'Projects on the map'),
      h('thead', {}, h('tr', {}, ['ID', 'Project', 'Node', 'Stage', 'Health'].map((x) => h('th', { scope: 'col' }, x)), h('th', { scope: 'col', class: 'num' }, 'Lat'), h('th', { scope: 'col', class: 'num' }, 'Lon'))),
      listBody)),
  );
  zoom(null);
  checkLoc();
}

// ================= Access =================
function renderAccess() {
  const p = document.getElementById('p-access');
  const A = D.access;
  const label = (it) => ({ 'sheet:Metrics': 'Metrics sheet', 'report:Gulfwide': 'Gulfwide report', dashboard: 'Dashboard' }[it] || (it.startsWith('sheet:') ? nodeName(it.slice(6)) : it));
  const mx = table(['Person', ...A.items.map((it) => label(it))], A.people.map((who) => h('tr', {}, h('th', { scope: 'row' }, who), A.items.map((it) => h('td', {}, (A.share[who] || {})[it] || '')))), { caption: 'Sharing plan' });
  const passed = A.checks.filter((c) => c.pass).length;
  p.replaceChildren(
    h('h2', {}, 'Who sees and edits what'),
    h('p', { class: 'intro' }, 'Each node database stays private to its node. Node leads edit only their own sheet. Partners and funders see the dashboard and nothing else. The sync reads with a Viewer account, so it can never change a node sheet.'),
    scroller('Sharing plan', mx, 'scrollx'),
    h('p', { class: 'callout' }, 'The setting that makes this work: the dashboard report widgets use the viewer mode "Last Widget Editor", so viewers see what the program manager sees without being shared to the node sheets. With "Their own perspective", partners would see empty widgets, and a published dashboard would show nothing at all.'),
    h('h3', {}, `Checks (${passed} of ${A.checks.length} pass)`),
    h('ul', { class: 'checks' }, A.checks.map((c) => h('li', { class: c.pass ? '' : 'fail' }, c.name, c.detail ? h('span', { class: 'd' }, ` (${c.detail})`) : null))),
  );
}

// ================= Handoff =================
function mdToNodes(md) {
  const out = [];
  let list = null;
  const inline = (t) => {
    const parts = t.split(/(`[^`]+`)/);
    return parts.map((x) => (x.startsWith('`') ? h('code', {}, x.slice(1, -1)) : x));
  };
  for (const line of md.split('\n')) {
    if (/^# /.test(line)) { list = null; out.push(h('h1', {}, line.slice(2))); }
    else if (/^## /.test(line)) { list = null; out.push(h('h2', {}, line.slice(3))); }
    else if (/^- /.test(line)) { if (!list || list.tagName !== 'UL') { list = h('ul', {}); out.push(list); } list.append(h('li', {}, inline(line.slice(2)))); }
    else if (/^\d+\. /.test(line)) { if (!list || list.tagName !== 'OL') { list = h('ol', {}); out.push(list); } list.append(h('li', {}, inline(line.replace(/^\d+\. /, '')))); }
    else if (line.trim() === '') list = null;
    else { list = null; out.push(h('p', {}, inline(line))); }
  }
  return out;
}
function renderHandoff() {
  const p = document.getElementById('p-handoff');
  const files = [
    ['files/field-dictionary.csv', 'Field dictionary', 'the 19 standard columns, types and values'],
    ['files/change-lists.csv', 'Change lists', 'every step for every node, and who does it'],
    ['files/rows-to-check.csv', 'Rows to check', 'each flagged row, its problem and what happens'],
    ['files/metrics-sheet-formulas.csv', 'Metrics sheet formulas', 'every cell formula of the Gulfwide Metrics sheet'],
    ['files/feature-layer-fields.json', 'Feature layer fields', 'schema for the hosted layer'],
    ['files/dashboard-build-spec.json', 'Dashboard build spec', 'widgets, sources, viewer modes and workflows'],
    ['files/maintenance-guide.md', 'Maintenance guide', 'the guide on this tab, as a file'],
  ];
  p.replaceChildren(
    h('h2', {}, 'Testing, handoff and maintenance'),
    h('div', { class: 'grid cols-2' },
      h('div', { class: 'widget guide' }, mdToNodes(GUIDE)),
      h('div', {},
        h('div', { class: 'widget' }, h('h3', {}, 'Workflows on each node sheet'),
          scroller('Workflows', table(['Workflow', 'When', 'Condition', 'Then'], D.workflows.map((w) => h('tr', {}, h('td', {}, w.name), h('td', {}, w.trigger), h('td', {}, w.condition), h('td', {}, w.action))), { caption: 'Workflows' }), 'scrollx'),
          h('p', { class: 'note' }, '"Review Due" is a checkbox column with one column formula: =IF(OR(ISBLANK([Last Reviewed]@row), [Last Reviewed]@row < TODAY(-60)), 1, 0)')),
        h('div', { class: 'widget' }, h('h3', {}, 'The first Monday reminder'),
          table(['Node', { t: 'Overdue', class: 'num' }, { t: 'Never reviewed', class: 'num' }], D.nodes.map((n) => h('tr', {}, h('th', { scope: 'row' }, n.name), h('td', { class: 'num' }, D.reminders[n.code].overdue), h('td', { class: 'num' }, D.reminders[n.code].never))), { caption: 'Reviews due' }),
          h('p', { class: 'note' }, 'Mobile-Perdido has no review date column yet, so all its rows start as never reviewed.')),
        h('div', { class: 'widget' }, h('h3', {}, 'Downloads'), h('ul', { class: 'downloads' }, files.map(([href, t, d]) => h('li', {}, h('a', { href, download: '' }, t), `: ${d}`)))),
        h('div', { class: 'widget' }, h('h3', {}, 'Tests'), table(['Suite', { t: 'Checks', class: 'num' }], D.tests.suites.map((x) => h('tr', {}, h('td', {}, x.suite), h('td', { class: 'num' }, `${x.passed} of ${x.total}`))), { caption: 'Test suites' }))),
    ),
  );
}

// ================= Measured =================
function renderMeasured() {
  const p = document.getElementById('p-measured');
  const at = D.assessments;
  const b = D.merge.before, a = D.merge.after;
  const syncChecks = D.sync.checks.filter((c) => c.pass).length;
  const accessPassed = D.access.checks.filter((c) => c.pass).length;
  const planted = D.dashboard.planted.filter((x) => x.caughtByOwnRuleOnly).length;
  const qa = D.qa;
  p.replaceChildren(
    h('h2', {}, 'Measured, and not measured'),
    h('h3', {}, 'Measured'),
    h('ul', {},
      h('li', {}, `Assessment: standard fields right as they stand: ${D.nodes.map((n) => `${n.name} ${at[n.code].summary.asIs} of 19`).join(', ')}. ${D.assessTest.found} of ${D.assessTest.planted} planted row problems found, plus ${D.assessTest.unplanted} I did not plant.`),
      h('li', {}, `Report columns: ${b.choices} offered across the five sheets as they stand (${b.singleSheet} from one sheet only); ${a.choices} after the change list, with ${a.standardInAll} of ${a.standardTotal} standard columns in all five sheets.`),
      h('li', {}, `Roll-up: ${T.projects} projects. Formulas, roll-up and a recount from the raw sheets agree on projects, stages, acres, shoreline, cost and funding. ${D.metrics.refs} of 100 cross-sheet references used.`),
      h('li', {}, `Map sync: ${syncChecks} of ${D.sync.checks.length} checks with the official SDKs against local stand-ins: ${D.sync.test.first.adds} added on the first run, ${D.sync.test.first.held.length} held back with a reason, nothing changed on the second run, edits arrive as exact adds, updates and deletes, a renamed column stops only its node.`),
      h('li', {}, `Access: ${accessPassed} of ${D.access.checks.length} sharing checks pass.`),
      h('li', {}, `Dashboard build rules: the spec passes ${D.dashboard.rules.length} of ${D.dashboard.rules.length}; ${planted} of ${D.dashboard.planted.length} planted mistakes caught, each by its own rule only.`),
      h('li', {}, `Tests: ${D.tests.passed} of ${D.tests.total} checks.${qa ? ` Browser: ${qa.checksPassed} of ${qa.checksTotal} checks; axe ${qa.axe}: ${qa.violations} violations in ${qa.views} views.` : ''}`)),
    h('h3', {}, 'Not measured'),
    h('ul', {},
      h('li', {}, 'Your real node sheets, sharing and Smartsheet plan. The five sheets here are invented to show the usual kinds of drift; the assessment of yours is the first step of the work.'),
      h('li', {}, 'Smartsheet itself. The metrics formulas are evaluated by a small evaluator written for this page, and the workflows are a written spec. Both get built and tested in a copy of one node sheet first.'),
      h('li', {}, 'ArcGIS Online itself. The sync runs against local stand-ins that answer the documented endpoints, not against a live layer.'),
      h('li', {}, 'How node leads keep the sheets current over months.')),
    h('h3', {}, 'What was run'),
    scroller('What was run', table(['Check', 'Result', 'Command'], [
      ['Engine, assessment, roll-up, sync, access, build rules', `${D.tests.passed} of ${D.tests.total}`, 'npm test'],
      ['Browser: functions, accessibility, overflow, headers, links', qa ? `${qa.checksPassed} of ${qa.checksTotal}` : 'not run yet', 'node tools/site_qa.mjs'],
      ['Sync against your accounts, no writes', 'needs your tokens', 'node tools/sync.mjs --dry-run'],
    ].map((r) => h('tr', {}, r.map((v, i) => h('td', {}, i === 2 ? h('code', {}, v) : v)))), { caption: 'What was run' }), 'scrollx'),
  );
}

renderDashboard();
renderAssess();
renderFields();
renderRollup();
renderMap();
renderAccess();
renderHandoff();
renderMeasured();
const start = document.getElementById('t-' + (location.hash || '').slice(1));
if (start) select(start, false);
document.documentElement.dataset.ready = '1';
