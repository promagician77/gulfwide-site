# Gulfwide Dashboard: five node sheets, one dashboard, one map (demo page)

Static page. Deploy this folder as is (`vercel deploy`); `vercel.json` sets the headers and there is no build step.

The program, its five nodes, 188 projects, partners and people are fictional; places and counties are real Gulf geography. Smartsheet and ArcGIS behavior is from their documentation. The page is not connected to Smartsheet or ArcGIS Online.

## Measured
- Assessment of five node sheets as they grew: standard fields as they stand: Coastal Bend 15 of 19, Barataria 4 of 19, Mississippi Sound 16 of 19, Mobile-Perdido 4 of 19, Panhandle 8 of 19. 36 of 36 planted problems found, plus 3 that were not planted ("$1.2M"-style budgets rounded below the money already secured).
- Report columns: across the five sheets as they stand, a report offers 53 columns to pick, 35 of them from one sheet only, with "Funding Sources" split 2 ways, "Health" split 2 ways, "Stage" split 3 ways, "Start" split 2 ways. After the change list: 21 columns, 18 of 18 standard columns found in 5 of 5 sheets.
- Roll-up: 188 projects; Gulfwide Metrics formulas, the roll-up and an independent recount from the raw sheets agree on projects, stages, acres (18,371.9), shoreline (205,683 ft), cost and funding secured. 40 of 100 cross-sheet references used.
- Map sync (official Smartsheet SDK and ArcGIS REST JS against local stand-ins): first run adds 183, holds 5 back with a reason; second run changes nothing; 3 edits, 1 deletion and 2 new rows arrive as exactly 3 updates, 1 delete and 2 adds; a renamed column stops only that node and leaves its points on the map.
- Access: 41 of 41 sharing checks pass.
- Dashboard build rules: the spec passes 7 of 7; 7 of 7 planted mistakes caught, each by its own rule only.
- Tests: 177 of 177 checks. Browser: 28 of 28; axe 4.14.1: 0 violations in 32 views.

## Not measured
- Your real node sheets, sharing and plan: the five sheets here are made up to show the kinds of drift that happen.
- Smartsheet itself: formulas are evaluated by a small evaluator written for this page; workflows are a written spec.
- ArcGIS Online itself: the sync runs against local stand-ins that answer the documented endpoints.
- Use by node leads over time.

Map outlines: US Census Bureau (us-atlas) and Natural Earth (world-atlas), public domain. Fonts: Crimson Pro, Encode Sans, B612 Mono (SIL Open Font License, files in /fonts).

Prepared by Santiago
