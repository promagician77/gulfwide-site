# Gulfwide Dashboard: maintenance guide

For the program manager and the five node leads. Short steps, plain words.

## What lives where

- Each node keeps its own sheet. Node leads edit only their own sheet.
- The Gulfwide report reads all five node sheets. Nobody types into it.
- The Gulfwide Metrics sheet counts and adds up the five sheets with formulas. Nobody types into it.
- The dashboard shows the metrics sheet and two reports.
- The map is a hosted feature layer in ArcGIS Online. A sync copies the node sheets into it. The sync only reads Smartsheet.

## Every week (node leads, five minutes)

1. Open your node sheet.
2. Filter on "Review Due". These rows have not been checked for 60 days, or never.
3. Check Stage, Health and the numbers. Fix what changed.
4. Set "Last Reviewed" to today on each row you checked.

The Monday reminder lists the same rows.

## Rules that keep the roll-up working

- Do not rename the 19 standard columns. Do not change their type.
- Pick values from the dropdowns. Do not type new ones.
- Add your own columns if you need them. Put them after the standard columns. They stay on your sheet and are left out of the roll-up.
- Never reuse a Project ID. A new project gets the next number.
- Coordinates are decimal degrees. Longitude is negative in the Gulf.

## If someone renames a standard column

- The Gulfwide report shows a second column with the new name.
- The next sync stops for that node and names the column. The node's points stay on the map, unchanged.
- Fix: rename the column back. The next sync catches up.

## Add a sixth node

1. Copy an existing node sheet with "Save as new", without data. The columns copy with the same names and types.
2. Share it: node lead as Editor, program manager as Admin, sync account as Viewer.
3. Add the sheet to the Gulfwide report and the two dashboard reports (Sheets to include).
4. In the Gulfwide Metrics sheet, add a row and eight cross-sheet references. The sheet uses 40 of its 100 references today.
5. Add the new sheet ID to the sync settings file. Run the sync once with --dry-run, then for real.
6. Add the node's code to the map's node list.

## Add a standard field

1. Agree the name, type and values with the node leads first.
2. Add the column to all five sheets with exactly the same name and type.
3. Add it to the reports that should show it.
4. If the map needs it, add a field to the feature layer and to the sync.

## The sync

- Runs on a schedule (every hour is plenty). It reads with a Smartsheet account that has Viewer access only.
- It adds new projects, updates changed ones and removes deleted ones. It matches on Project ID.
- Rows without coordinates, or with a point outside their node, stay off the map. They are listed in the Data check report.
- If a run fails, nothing is half-done on the map: each batch is all or nothing.
- Tokens: the Smartsheet token and the ArcGIS key live in the scheduler's secret store. Replace them once a year, or when someone leaves.

## Who to ask

- Program manager: sharing, reports, dashboard, new nodes.
- GIS lead: the feature layer, the web map, the sync schedule.
