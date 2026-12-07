// Reading Smartsheet API sheet JSON (GET /sheets/{id}) into plain rows.

export function columnsByTitle(sheet) {
  return Object.fromEntries(sheet.columns.map((c) => [c.title, c]));
}

// The value of one cell as the app shows it: arrays for multi-select, email+name for contacts.
export function cellValue(cell, column) {
  if (!cell) return null;
  if (column.type === 'MULTI_PICKLIST') {
    if (cell.objectValue && Array.isArray(cell.objectValue.values)) return cell.objectValue.values.slice();
    if (cell.value === undefined || cell.value === null || cell.value === '') return null;
    return String(cell.value).split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (column.type === 'CONTACT_LIST') {
    if (cell.objectValue && cell.objectValue.email) return { email: cell.objectValue.email, name: cell.objectValue.name || cell.displayValue || '' };
    if (cell.value === undefined || cell.value === null) return null;
    return { email: String(cell.value).includes('@') ? String(cell.value) : null, name: cell.displayValue || String(cell.value) };
  }
  if (cell.value === undefined || cell.value === null || cell.value === '') return null;
  return cell.value;
}

export function rowsAsObjects(sheet) {
  const byId = Object.fromEntries(sheet.columns.map((c) => [c.id, c]));
  return sheet.rows.map((r) => {
    const o = { _rowId: r.id, _rowNumber: r.rowNumber, _permalink: r.permalink || null, _modifiedAt: r.modifiedAt || null };
    for (const c of sheet.columns) o[c.title] = null;
    for (const cell of r.cells) {
      const col = byId[cell.columnId];
      if (col) o[col.title] = cellValue(cell, col);
    }
    return o;
  });
}

// What the API returns for the same sheet when the caller does not ask for level=2:
// multi-select dropdowns come back as Text/Number columns holding a joined string.
export function asLevel(sheet, level) {
  if (level >= 2) return sheet;
  const multi = new Set(sheet.columns.filter((c) => c.type === 'MULTI_PICKLIST' || (level < 1 && c.type === 'MULTI_CONTACT_LIST')).map((c) => c.id));
  return {
    ...sheet,
    columns: sheet.columns.map((c) => (multi.has(c.id) ? { ...c, type: 'TEXT_NUMBER', version: 0, options: undefined } : c)),
    rows: sheet.rows.map((r) => ({
      ...r,
      cells: r.cells.map((cell) => (multi.has(cell.columnId) ? { columnId: cell.columnId, value: cell.displayValue, displayValue: cell.displayValue } : cell)),
    })),
  };
}

export const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
