# Architecture authoring, drawings and Three.js — 100 acceptance items

Date: 2026-12-12. Status: `executable` after the release checks below, with professional and device review gates remaining. This is a coordinated architecture batch, not a claim of 100 separate applications or construction-ready CAD.

Routes: `/design#cad-authoring-title` and its committed Three.js preview. Related: [#74 architectural deliverables](https://github.com/ummahbuild/mosque.build/issues/74), [#29 coordinated geometry](https://github.com/ummahbuild/mosque.build/issues/29), [#26](https://github.com/ummahbuild/mosque.build/issues/26) and [#30](https://github.com/ummahbuild/mosque.build/issues/30) responsive QA. These broader issues remain open.

## Acceptance ledger

### Hosted openings

1. Author a window on an existing semantic wall.
2. Author an open passage on an existing semantic wall.
3. Convert an existing opening between window, passage and door through a reviewed command.
4. Rename an opening while retaining its stable identifier.
5. Rehost an opening to another wall without recreating the element.
6. Edit opening height from the inspector.
7. Edit opening bottom elevation from the inspector.
8. Review offset, width, height, bottom, kind and host as one atomic property change.
9. Display the selected host’s length and height beside the input fields.
10. Calculate opening top elevation from the current height and bottom inputs.

### Opening integrity and recovery

11. Require door bottoms to remain at level zero in the new property workflow.
12. Reject blank, nonnumeric and nonfinite dimensions before a model mutation.
13. Require bounded, nonempty names on new opening/property commands.
14. Reject unsupported opening classifications.
15. Disable opening creation when no host walls exist, with an explanation.
16. Apply the existing horizontal host-fit checks to rehosting and property edits.
17. Apply the existing vertical host-fit checks to height and bottom edits.
18. Preserve valid stacked windows above doors while blocking true two-axis overlap.
19. Make window/passage creation and property changes undoable and redoable.
20. Preserve the new geometry through guarded local saves and model/history imports.

### Walls and coordinated dimensions

21. Edit wall height through a previewed command.
22. Edit wall thickness through a previewed command.
23. Assign the existing phase to a wall.
24. Assign the new phase to a wall.
25. Assign the temporary phase to a wall.
26. Assign the demolish phase to a wall.
27. Preserve wall endpoints and room boundary associations when changing properties.
28. Block a wall-height reduction that would cut through a hosted opening.
29. Mark custom wall dimensions with a custom conceptual type instead of retaining a misleading family label.
30. Show custom wall types accurately in the existing family selector.

### Actual cutouts in the conceptual model

31. Derive renderer-neutral wall panels around hosted openings.
32. Remove window voids from the Three.js wall surface.
33. Extend door voids to the floor when their bottom is zero.
34. Preserve the wall below an elevated window.
35. Preserve wall above openings and between vertically stacked openings.
36. Support multiple horizontally separated openings on one wall.
37. Union overlapping cut rectangles defensively instead of double-subtracting void area.
38. Merge compatible adjacent panels to avoid needless geometry subdivisions.
39. Avoid zero-area meshes when an opening occupies the full wall rectangle.
40. Retain stable wall/opening identifiers on the generated Three.js meshes.

### Drawing projections

41. Add a Drawings authoring view beside Model, Schedule and Review.
42. Derive a floor-plan projection from the same current model revision.
43. Derive an individual wall elevation using its start-to-end coordinate frame.
44. Render opening sill and head positions in wall elevations.
45. Show overall wall length and height dimensions in an elevation.
46. Show each elevation opening’s width and height.
47. Show opening bottom elevation in the elevation view.
48. Show the level datum elevation without inventing a survey reference.
49. Handle diagonal and reversed wall directions using actual wall length.
50. Explain that a wall elevation is neither a compass façade nor a building section.

### Plan review and navigation

51. Show wall-path dimensions on the plan.
52. Show overall plan extents.
53. Switch dimension display between metres and millimetres without changing model units.
54. Toggle element labels independently of geometry.
55. Toggle dimensions independently of geometry.
56. Toggle closed-room fills independently of wall lines.
57. Toggle opening marks with an explicit hidden-information warning.
58. Filter drawing geometry by construction phase, including host-aware opening filtering.
59. Exclude room fills when their full boundary is not present in the phase filter.
60. Show a meaningful empty state for missing elevation walls or empty phases.

### Shared selection and geometric quantities

61. Select walls from the new drawing with mouse or keyboard.
62. Select openings from plan and elevation with mouse or keyboard.
63. Select spaces from room polygons and the room legend.
64. Preserve selection when returning from Drawings to the Model inspector.
65. Display named room areas derived from closed wall paths, explicitly excluding occupancy claims.
66. Show gross wall-face area.
67. Show total geometric opening area.
68. Show net wall-panel area after cutting openings.
69. Show conceptual prism volume based on net area and wall thickness.
70. Filter quantity summaries by the displayed phase/wall and state exclusions for joints, finishes, reinforcement, waste and prices.

### View controls and measured sheets

71. Zoom drawings in and out with bounded controls.
72. Pan drawings left, right, up and down with keyboard-accessible buttons.
73. Fit the drawing and reset pan without altering model geometry.
74. Distinguish screen zoom from physical export scale.
75. Export A4 sheets with physical millimetre dimensions.
76. Export A3 sheets with physical millimetre dimensions.
77. Choose portrait or landscape paper orientation.
78. Choose 1:50, 1:100, 1:200 or 1:500 drawing scale.
79. Calculate the physical drawing footprint and block exports that do not fit.
80. Suggest a supported fitting scale without silently changing the user’s selected scale.

### Safe drawing handoff

81. Download a standalone vector SVG drawing sheet.
82. Include a physical scale bar and a 100%-printing verification instruction.
83. Include model revision, level, view and phase on the sheet.
84. Include an explicit conceptual/not-for-construction boundary.
85. Escape user-entered XML text and reject unsupported sheet settings.
86. Clip drawing content to the sheet frame so long labels cannot cover the title/footer.
87. Block exporting a stale revision at the export boundary.
88. Disable export while a model revision/import/recovery needs resolution.
89. Block invalid geometry and empty drawings rather than exporting plausible partial results.
90. Report a download request rather than claiming the file was definitely delivered.

### Three.js review and usability

91. Add perspective, top, front, back, left and right model camera presets.
92. Filter the Three.js model by wall phase and explain empty phase views.
93. Color wall phases consistently enough to distinguish renovation states.
94. Toggle wireframe rendering across the authored model.
95. Toggle translucent opening placement markers while leaving the actual cutouts intact.
96. Add an optional reference grid that is explicitly not a structural slab.
97. Highlight a wall or opening from a named element selector.
98. Jump from a highlighted 3D element to its Model inspector without bypassing an active preview.
99. Release graphics contexts, geometry, materials, observers and listeners when switching views or unmounting.
100. Keep new controls labeled, touch-sized, keyboard-accessible and responsive, with visible focus and review/error explanations.

## Architecture and source boundaries

- Domain commands, wall panels, room rings, projections and quantities remain renderer-neutral. Three.js objects exist only in the adapter/view layer.
- Existing CAD schema and project-package keys remain unchanged. Commands preserve stable IDs and use the established preview/commit/history/local-recovery pipeline.
- Views and sheet preferences are session-only; the authored model persists. No database, authentication, RLS, API or external factual data is added.
- Geometry is authored by the user, not surveyed or independently verified. Phase is a user planning input. No permit, religious, structural, accessibility or material-performance approval is inferred.
- Cut walls are rectangular conceptual panel solids. They do not solve wall joins, curved surfaces, framing, lintel design, exact B-rep topology or fabrication. Door/window/passage markers remain placement proxies.
- SVG is a conceptual exchange artifact, not a PDF issue register, IFC certification, full building elevation or cut-plane section. Long labels can overlap; text and scale require visual review before sharing. A filtered view is not a complete building drawing.
- Quantities describe one face per wall and prism geometry. They exclude intersections/joints, finishes, reinforcement, waste, labor, costs, net usable space and verified occupancy.

## Verification gates

- Unit: `tests/cad-architecture-expansion.test.mjs` covers new commands, host/overlap/height failures, panel union/areas, actual Three.js ray intersections, phase filtering, resource disposal, projection geometry, paper scales, XML escaping and stale exports.
- Integration: preview/commit/cancel/undo/redo, local save/read, model/history export/import, drawing projection and Three.js adapter consume the same model. Existing CAD, package and recovery tests remain in the full suite.
- Security: new exports treat names/titles as text. No scripts or remote assets are embedded in SVG. Shared-data/RLS tests are not applicable to this local-only batch; RLS remains mandatory before shared-project work is added.
- Accessibility/mobile: exercise keyboard selection, visible focus, native form validation, mobile widths and WebGL fallback. Full screen-reader certification, physical devices and installed standalone apps remain separate human gates.
- Professional review: conceptual geometry and quantities require qualified local review before actual construction, procurement or compliance use.

## Next architecture work

1. Add reviewed dimension/source annotations and survey tolerance evidence before calling any drawing as-existing.
2. Develop genuine section-plane geometry and multi-wall exterior elevation occlusion; keep unsupported section controls unavailable until tested.
3. Add measured wall layers, opening frames and join rules without losing stable host relationships.
4. Develop PDF sheets and a revisioned issue register with visible unresolved evidence and stale-model checks.
5. Evaluate exact-solid IFC exchange against an explicit schema and round-trip fixtures before claiming construction BIM compatibility.

## Executed verification — 2026-12-12

- Full test suite: **1,514 passed, 1 optional IFC test skipped**, 0 failed. The new architecture suite contributes **116 passing cases**.
- `pnpm validate`, `pnpm privacy:scan`, TypeScript and the Next.js production build passed. The repository has no separate lint script.
- Browser testing used a production build on an isolated localhost origin with a synthetic starter model. Created a window and passage, committed a wall height/phase edit, and confirmed overlap and insufficient host-height previews cannot be committed.
- Drawing checks: revision 4 displayed the 8 m × 4 m wall, 1.2 m window, 1 m sill and 2.2 m passage; millimetre labels matched the model. A4 portrait at 1:50 blocked export; A3 landscape at 1:100 downloaded a valid 420 × 297 mm SVG. Parsed the actual downloaded XML to verify sheet dimensions, revision, scale and conceptual boundaries.
- Three.js checks: real opening cutouts with markers hidden, camera presets, phase filters, empty-phase explanation, wireframe, reference grid and highlight-to-editor navigation. Browser console had no captured errors or warnings during these flows.
- Responsive controls checked at **320, 390, 768, 1024 and 1440 px**; document width matched the viewport and new controls did not protrude beyond it.
- Browser QA found and corrected oversized native SVG focus outlines; the drawing uses a bounded focus stroke. Perspective camera directions are normalized so the default diagonal view does not place the model unnecessarily far away.
- Evidence: [desktop elevation](qa/2026-12-12/architecture-elevation-desktop.png), [saved 3D model](qa/2026-12-12/architecture-three-desktop.png), [mobile elevation](qa/2026-12-12/architecture-elevation-mobile.png). These are synthetic conceptual geometry, not a real mosque survey.
- Limits: this is responsive browser verification, not physical-device, installed-app or full screen-reader certification. Drawing labels may require zoom and visual review. Professional construction/compliance review remains outstanding by design.

Final rebuild passed after the visual corrections. Browser recheck confirmed the bounded selection stroke, Enter-key element selection, 200% drawing zoom, and reload recovery of revision 4 with 7 walls and 3 openings.
