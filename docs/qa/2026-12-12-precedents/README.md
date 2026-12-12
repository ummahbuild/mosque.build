# Mosque references and component workflow — verification

Date: 2026-12-12. Tested production build on an isolated local origin, with synthetic default study data. No user project was replaced. See [feature contract and review gates](../../MOSQUE_PRECEDENTS_COMPONENTS.md).

## Automated results

- `pnpm test`: 1,526 tests, 1,524 passed, zero failed; two optional independent IFC tests skipped in the normal run.
- Both optional tests were then run with `IFC_VALIDATION_PYTHON` pointing to an isolated IfcOpenShell **0.8.4.post1** + pytest environment: **22/22 focused tests passed**, zero skips. All ten new recipes and six original presets passed schema/EXPRESS checks and tessellated every exported element.
- TypeScript check and final `pnpm web:build`: passed; 101 static routes generated.
- `pnpm validate`: passed — 63 frames, 6,315 normalized features, 20 public routes.
- `pnpm privacy:scan`: passed.
- Locked web dependency audit: no known vulnerabilities found.
- `git diff --check`: passed. No standalone lint script is configured in either package.

The screen and roof tests intersect the **actual Three.js meshes**: rays pass through apertures and hit solid portions. They also verify coordinate transforms, positive profiles, hole winding, hosted IFC openings, wall-only room handoff, import validation, reference provenance, legacy saves and column clashes.

## Browser flow evidence

Checked in the in-app Chromium browser at **1440 × 1000**, **390 × 844** and **320 × 740**:

1. Search with no match displays a useful empty state; Reset restores all ten records.
2. Accent-insensitive Eşrefoğlu search, country filtering and source selection work.
3. Selimiye displays a source-photo fallback rather than an unrelated Süleymaniye image.
4. A loaded Kairouan photo displays creator and CC BY-SA 2.0 attribution.
5. Reference cards retain their full content height, including long titles.
6. On-demand Three.js previews load; roofs can be hidden, top view works, and the native component selector selects columns by keyboard.
7. Cross-page Bait Ur Rouf selection opens a review. Loading into the editor leaves the current model unchanged; Save stays disabled until Apply.
8. Apply changes the model from 0 to 10 pierced screens and 11 to 20 hosted openings. Explicit Save and reload restore the reference and component choices.
9. A 1 m courtyard is rejected while the applied model stays intact. Discard resets the draft. Apply a 12 m court, then Undo, restores the prior 0 m court.
10. Downloaded GLB has the glTF 2 header, 54 nodes and both `roof-flat` and `portico-roof` nodes despite hiding the roof before export.
11. Final Patterns page `scrollWidth` equals viewport width at 320, 390 and 1440 pixels. Design editor also has no page overflow at 320/390 pixels. Existing pattern-source dropdown and lineage tab-strip overflow were corrected.
12. No browser warning/error entries during the exercised flows. Keyboard focus is visible. Preview labels and source eyebrows have legible contrast on their light background.

## Captures and rights

- [Reference library, desktop](reference-library-desktop.png): actual interface; embedded Kairouan photograph by **Damian Entwistle**, [Wikimedia source](https://commons.wikimedia.org/wiki/File:Great_Mosque_of_Kairouan_courtyard_and_portico.jpg), [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Photograph rights remain separate from the repository's MIT code license; the screenshot retains attribution.
- [Component preview, desktop](component-preview-desktop.png): original mosque.build conceptual model, not a historic reconstruction.
- [Component preview, mobile](component-preview-mobile.png): same renderer and keyboard-accessible component selector.

## Remaining gates

This is executable conceptual geometry. No actual Revit session, native mobile application, installed standalone session, assistive-technology user study, surveyed heritage reconstruction or professional engineering approval is claimed. A native Revit import/category review and architectural/cultural/professional reviews remain open. Shared project persistence/RLS are not introduced in this local-only change. IFC schema validity does not certify buildability or code compliance.
