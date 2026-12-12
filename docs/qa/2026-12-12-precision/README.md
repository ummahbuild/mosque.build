# Architecture precision verification — 2026-12-12

Feature status: `executable`; professional design approval remains open. See [scope, mathematical sources and review gates](../../ARCHITECTURE_PRECISION.md).

## Automated checks

- Full suite: 1,537 tests; 1,534 passed, zero failed, three optional IFC tests skipped in the normal run.
- Precision regressions: ten passed, one optional IFC test skipped. Includes rendered mesh bounds, circle construction/chord deviation, model quantities, legacy compatibility, malformed inputs, CSV injection handling and server-rendered accessibility semantics.
- Independent IFC run before the presentation-only follow-up: ten passed, zero skipped. Both new arch profiles parsed, validated and tessellated with IfcOpenShell 0.8.4.post1. No geometry/export logic changed afterward.
- TypeScript check and production build passed; 101 static routes.
- Repository validation and privacy scan passed. Dependency audit reported no known production vulnerabilities. No separate lint script exists.

## Browser checks

Tested the production build at `/design#building-geometry` in the in-app Chromium browser.

- Desktop 1280 × 900: apply two-centred profile, load 3D, select an arch through the component schedule and confirm matching inspector values.
- Invalid ratio 2 at the default wall height: explicit crown/roof error, old applied model preserved, save disabled, discard restores valid values.
- Save/reload retains the two-centred profile and ratio 1.2.
- 320 × 740 and 390 × 844: document scroll width equals viewport width; schedule scroll remains inside its own region. Numeric editor inputs are 16 px with at least 44 px height. The checkbox has a larger labeled target.
- Mobile circular profile and diamond screen changes apply successfully; screen inspector reports 20.5% geometric opening area (rounded from 20.48%).
- Keyboard Enter selects a component and visible focus remains outlined. Native labels, caption, column/row headers, pressed state and download status are present. Full assistive-technology review remains open.
- Browser-downloaded CSV contains basis/exclusions, units, solid/void roles and matching measurements. SVG parses as XML and contains the expected 4.680 m bay, 4.280 m clear arch span, 2.300 m spring and 0.642 m circular rise.
- No warning/error console entries observed during these flows.
- SVG-embedded labels were small on mobile; added a separate 16 px dimension summary and verified it at both widths.

[Screenshot: 320 px elevation](mobile-320.png) · [390 px](mobile-390.png) · [desktop model](desktop-model.png)

## Limits

This pass covers the changed architecture workflow, not every route or native installed-app behavior. RLS is not applicable to the local-only change. Native Revit/ArchiCAD round trips, structural capacity, thrust, bearings, material takeoff union, construction tolerances and professional review are not established by these checks. No measured monument dimensions are asserted.
