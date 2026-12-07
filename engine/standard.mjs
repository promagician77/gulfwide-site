// The standard field set every node sheet carries after the change list is applied,
// plus the five fictional nodes. Column types use the Smartsheet API names.

export const NOW = '2026-12-07';

export const NBS_TYPES = [
  'Living shoreline', 'Oyster reef', 'Marsh restoration', 'Dune and beach',
  'Wetland migration corridor', 'Green stormwater', 'Land conservation',
];
export const STAGES = ['Concept', 'Design and permitting', 'Funded', 'Construction', 'Complete'];
export const HEALTH = ['On track', 'Needs attention', 'Stalled'];
export const FUNDING_SOURCES = ['Federal grant', 'State', 'Local', 'Private', 'Settlement funds'];

export const NODES = [
  {
    code: 'CBD', name: 'Coastal Bend', state: 'TX', sheetId: 4410000000000101,
    counties: ['Nueces', 'San Patricio', 'Aransas'], countyFips: ['48355', '48409', '48007'],
    bbox: { latMin: 27.45, latMax: 28.25, lonMin: -97.7, lonMax: -96.75 },
    lead: { name: 'Luis Ortega', email: 'luis.ortega@example.org' },
    partners: ['Coastal Bend Shoreline Trust', 'Nueces Estuary Volunteers', 'Port Aransas Dune Club', 'Oso Bay Friends'],
    places: [
      ['Nueces Bay', 27.858, -97.43], ['Indian Point', 27.858, -97.335], ['Portland', 27.873, -97.318],
      ['Ingleside', 27.866, -97.205], ['Port Aransas', 27.832, -97.07], ['Oso Bay', 27.705, -97.325],
      ['Rockport', 28.02, -97.048], ['Shamrock Cove', 27.765, -97.158], ['Ward Island', 27.708, -97.29],
    ],
  },
  {
    code: 'BAR', name: 'Barataria', state: 'LA', sheetId: 4410000000000102,
    counties: ['Jefferson', 'Plaquemines', 'Lafourche'], countyFips: ['22051', '22075', '22057'],
    bbox: { latMin: 29.05, latMax: 29.85, lonMin: -90.45, lonMax: -89.7 },
    lead: { name: 'Marie Thibodeaux', email: 'marie.thibodeaux@example.org' },
    partners: ['Bayou Land Alliance', 'Barataria Marsh Keepers', 'Grand Isle Shore Partners'],
    places: [
      ['Grand Isle', 29.238, -89.995], ['Lafitte', 29.667, -90.105], ['Myrtle Grove', 29.63, -89.965],
      ['Bayou Dupont', 29.585, -90.04], ['Port Fourchon', 29.115, -90.2], ['Barataria Bay', 29.42, -89.95],
      ['Bayou Rigaud', 29.255, -90.02], ['Lake Salvador', 29.715, -90.2],
    ],
  },
  {
    code: 'MSS', name: 'Mississippi Sound', state: 'MS', sheetId: 4410000000000103,
    counties: ['Hancock', 'Harrison', 'Jackson'], countyFips: ['28045', '28047', '28059'],
    bbox: { latMin: 30.18, latMax: 30.55, lonMin: -89.55, lonMax: -88.4 },
    lead: { name: 'Kendra Lowe', email: 'kendra.lowe@example.org' },
    partners: ['Sound Oyster Collaborative', 'Back Bay Watershed Group', 'Harrison Greenways'],
    places: [
      ['Bay St. Louis', 30.309, -89.33], ['Pass Christian', 30.315, -89.247], ['Gulfport', 30.362, -89.092],
      ['Biloxi Back Bay', 30.425, -88.945], ['Ocean Springs', 30.405, -88.8], ['Gautier', 30.382, -88.62],
      ['Pascagoula', 30.352, -88.548], ['Long Beach', 30.348, -89.153],
    ],
  },
  {
    code: 'PER', name: 'Mobile-Perdido', state: 'AL/FL', sheetId: 4410000000000104,
    counties: ['Baldwin', 'Escambia'], countyFips: ['01003', '12033'],
    bbox: { latMin: 30.18, latMax: 30.65, lonMin: -88.0, lonMax: -87.15 },
    lead: { name: 'Ray Pruitt', email: 'ray.pruitt@example.org' },
    partners: ['Perdido Watershed Partners', 'Bon Secour Habitat League', 'Big Lagoon Stewards'],
    places: [
      ['Perdido Bay', 30.402, -87.452], ['Orange Beach', 30.288, -87.57], ['Big Lagoon', 30.318, -87.405],
      ['Bon Secour', 30.31, -87.73], ['Lillian', 30.412, -87.44], ['Gulf Shores', 30.255, -87.695],
      ['Innerarity Point', 30.335, -87.47], ['Soldier Creek', 30.37, -87.5],
    ],
  },
  {
    code: 'PAN', name: 'Panhandle', state: 'FL', sheetId: 4410000000000105,
    counties: ['Bay', 'Gulf', 'Franklin'], countyFips: ['12005', '12045', '12037'],
    bbox: { latMin: 29.55, latMax: 30.45, lonMin: -85.95, lonMax: -84.5 },
    lead: { name: 'Dana Whitfield', email: 'dana.whitfield@example.org' },
    partners: ['Forgotten Coast Restoration Co-op', 'St. Andrew Bay Stewards', 'Apalachicola Oyster Partners', 'Gulf County Greenways'],
    places: [
      ['St. Andrew Bay', 30.152, -85.705], ['Lynn Haven', 30.245, -85.65], ['Mexico Beach', 29.943, -85.413],
      ['Port St. Joe', 29.812, -85.302], ['St. Joseph Bay', 29.765, -85.37], ['Apalachicola', 29.727, -84.988],
      ['Eastpoint', 29.742, -84.876], ['Carrabelle', 29.851, -84.662], ['Callaway', 30.15, -85.58],
      ['Indian Pass', 29.685, -85.235], ['West Bay', 30.29, -85.85],
    ],
  },
];

export const NODE_NAMES = NODES.map((n) => n.name);
export const nodeByCode = Object.fromEntries(NODES.map((n) => [n.code, n]));
export const nodeByName = Object.fromEntries(NODES.map((n) => [n.name, n]));

// Gulf study area: anything outside this box cannot be a Gulf coast project.
export const STUDY_AREA = { latMin: 24.5, latMax: 31.5, lonMin: -98.5, lonMax: -80.0 };

// The standard fields. `key` is the internal name, `title` is the Smartsheet column title,
// `type` is the Smartsheet API column type.
export const STANDARD = [
  { key: 'name', title: 'Project Name', type: 'TEXT_NUMBER', primary: true, required: true, help: 'Short name a partner would recognize.' },
  { key: 'id', title: 'Project ID', type: 'TEXT_NUMBER', required: true, help: 'Node code and number, for example PAN-014. Never reused. The map uses it to match rows.' },
  { key: 'node', title: 'Node', type: 'PICKLIST', options: NODE_NAMES, required: true, help: 'One of the five nodes. Lets the map and the roll-up filter by node.' },
  { key: 'county', title: 'County or Parish', type: 'TEXT_NUMBER', required: true, help: 'Where the work happens.' },
  { key: 'type', title: 'NBS Type', type: 'PICKLIST', options: NBS_TYPES, required: true, help: 'Seven types, the same in every node.' },
  { key: 'stage', title: 'Stage', type: 'PICKLIST', options: STAGES, required: true, help: 'Where the project is now. One value.' },
  { key: 'health', title: 'Health', type: 'PICKLIST', options: HEALTH, required: true, help: 'On track, Needs attention or Stalled.' },
  { key: 'partner', title: 'Lead Partner', type: 'TEXT_NUMBER', required: false, help: 'Organization leading delivery.' },
  { key: 'lead', title: 'Node Lead', type: 'CONTACT_LIST', required: true, help: 'The person who keeps the row current. Gets the review reminders.' },
  { key: 'cost', title: 'Estimated Cost', type: 'TEXT_NUMBER', unit: 'USD', required: false, help: 'Whole dollars, no text.' },
  { key: 'secured', title: 'Funding Secured', type: 'TEXT_NUMBER', unit: 'USD', required: false, help: 'Whole dollars committed so far.' },
  { key: 'sources', title: 'Funding Sources', type: 'MULTI_PICKLIST', options: FUNDING_SOURCES, required: false, help: 'Pick every source that applies.' },
  { key: 'acres', title: 'Acres', type: 'TEXT_NUMBER', unit: 'ac', required: false, help: 'Area restored or protected.' },
  { key: 'shoreline', title: 'Shoreline (ft)', type: 'TEXT_NUMBER', unit: 'ft', required: false, help: 'Feet of shoreline treated. Required for living shorelines.' },
  { key: 'start', title: 'Start Date', type: 'DATE', required: false, help: 'Construction start, or planned start.' },
  { key: 'end', title: 'Est. Completion', type: 'DATE', required: false, help: 'Planned or actual completion.' },
  { key: 'lat', title: 'Latitude', type: 'TEXT_NUMBER', unit: 'deg', required: true, help: 'Decimal degrees, WGS84, for example 29.7271.' },
  { key: 'lon', title: 'Longitude', type: 'TEXT_NUMBER', unit: 'deg', required: true, help: 'Decimal degrees, negative in the Gulf, for example -84.9880.' },
  { key: 'reviewed', title: 'Last Reviewed', type: 'DATE', required: true, help: 'Date the node lead last checked this row. Drives the reminder.' },
];

export const STD_BY_KEY = Object.fromEntries(STANDARD.map((f) => [f.key, f]));
export const STD_BY_TITLE = Object.fromEntries(STANDARD.map((f) => [f.title, f]));

// Columns a node keeps for its own use. They stay on the node sheet and are left out of the roll-up.
export const NODE_EXTRAS = { PAN: ['Priority Tier'], MSS: ['Community Meeting Date'] };

export const TYPE_LABEL = {
  TEXT_NUMBER: 'Text/Number', PICKLIST: 'Dropdown (single)', MULTI_PICKLIST: 'Dropdown (multi)',
  CONTACT_LIST: 'Contact list', MULTI_CONTACT_LIST: 'Contact list (multi)', DATE: 'Date', CHECKBOX: 'Checkbox',
};
