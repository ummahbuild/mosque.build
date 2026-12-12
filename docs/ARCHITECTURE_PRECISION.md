# Arch geometry, elevations and component measurements

Updated 2026-12-12. Status: `executable`. Entry: `/design#building-geometry` → **Courtyard, columns, arcade, screens and roof lights** and **Elevation and component measurements**.

## Implemented accuracy improvements

The earlier `segmental` value actually generated an elliptical upper arc; `pointed` generated angular sides. Existing saved geometry remains unchanged and the selector now names these legacy forms accurately. Two new choices use circle construction:

- **Circular segment:** half-span `a`, rise `h`, radius `R = (a² + h²)/(2h)`, centre `(0, h − R)`. Rise/half-span ratio is 0.15–1; 1 produces a semicircle.
- **Two-centred pointed:** half-span `a`, rise `h > a`, radius `R = (a² + h²)/(2a)`, symmetric centres on the springing line at `±(R − a)`. Two arcs meet at the crown. The supported ratio is greater than 1 and at most 2.
- Curves are sampled by angle so each chord deviates at most **0.002 m** from its circle. Endpoints and crown are explicit. This is a geometric discretization tolerance, not a construction tolerance.
- Editable springing height, rise ratio and edge offset determine the actual model. The arch, columns and spandrel share one geometry function. A crown that exceeds the available wall height is rejected before Apply.
- Band offset expands both half-span and crown rise. Inner and outer arcs have independent centres/radii; **normal band thickness is not constant**. No masonry thickness or load capacity is prescribed.
- Profiles, optional parameters and IFC/GLB output use the existing renderer-neutral schema. Existing records without these optional fields retain legacy geometry. Imports validate bounds, ratios and fit; unknown fields are removed.

## Drawings and measurements

The applied model supplies a single repeated arrival-bay elevation with columns, arch, spandrel, roof datum, bay width, clear arch span, spring height and rise. SVG export uses metre coordinates; it is a dimensioned conceptual view, not a scaled construction sheet or fabrication instruction. Arrival disabled: the UI explains why the elevation is absent.

Each selected component reports its X/Y/Z envelope and modeled solid volume; opening elements explicitly report **void volume**. A scrollable, keyboard-accessible schedule selects the same element in the 3D model. Screen records expose geometric face area, hole area and open percentage; these do not imply airflow, daylight or safety performance.

Volume basis:

- Extrusion: polygon area minus profile-hole areas, multiplied by extrusion depth.
- Closed faceted shell: signed tetrahedral volume, using a local origin for numerical stability; absolute value handles winding reversal.
- Bounds: canonical axis transforms applied to actual solid vertices, checked against Three.js mesh bounds.
- Per-element sums do not subtract intersections between different elements. No overall procurement/material total is presented. Density, material, reinforcement, joints, wastage, labor, geography, prices and costs are excluded.
- CSV includes units, provenance reference ID, exclusions and an explicit solid/void column. Formula-like cell values are neutralized.

## Mathematical and terminology sources

Sources observed **2026-12-12**; confidence `source_backed`; review status `technical_review_pending`. Only the mathematical/terminology statements below are used. No source images or prose are redistributed; equations and implementation are independently expressed.

1. [Wolfram MathWorld — Circular Segment](https://mathworld.wolfram.com/CircularSegment.html), Eric W. Weisstein. Chord, radius and segment-height relationships support the circular construction. The implemented radius formula is algebraically derived from the chord/height relation. Rights: source text/images retain their original rights; link and original summary only.
2. [BIET — Building Material and Construction Engineering lecture notes](https://biet.edu.in/wp-content/uploads/2025/08/BMCT-Sunita-mam.pdf), Sunita Samantasighar, PDF pp. 39–40. Used only for one-/two-centre arch terminology and the distinction between segmental and pointed profiles. Structural sizing/strength statements in these notes are **not** implemented or endorsed. Rights: source document retains its original rights; link and original summary only.

Two-centred coordinates follow directly from intersecting equal circles with a common springing line and crown. Neither formula identifies a mosque lineage, authenticates a historic detail, nor infers dimensions from an image.

## Code map

- [Arc construction, shared profiles and validation](../apps/web/lib/parametric-building.ts)
- [Solid measurements and CSV](../apps/web/lib/building-measurements.ts)
- [Elevation and schedule interface](../apps/web/components/building-precision-panel.tsx)
- [Component editor](../apps/web/components/building-component-editor.tsx)
- [Precision regression tests](../tests/building-precision.test.mjs)

## Acceptance and review gates

| Gate | Required evidence |
| --- | --- |
| Unit | Circle residuals, exact endpoints/crowns, chord error, malformed settings, ratio/roof fit, legacy preservation, analytic extrusion volume, translation-stable shell volume, screen porosity |
| Integration | Applied geometry drives elevation, mesh, measurements and export; actual rendered bounds agree in every axis; save/import preserve optional parameters; IFC independently parses and tessellates |
| Security / RLS | Bounded JSON and numeric fields; unknown properties dropped; CSV formula neutralization; SVG constructed solely from validated numeric geometry and fixed strings. No remote/shared project data added; RLS not applicable to this local-only slice |
| Accessibility | Named native inputs, explicit errors, 2D/text alternative, keyboard schedule selection, visible focus, download status, table caption/headers and labeled scroll region; full assistive-technology review still open |
| Mobile/web | Browser test at 320/390 px and desktop: no page overflow, control changes, applied preview, save/reload, invalid geometry recovery, scrollable schedule and exports |
| Provenance | Formula sources above carry observed date, rights, confidence and review state; no new monument measurements or engineering claims |
| Professional | Architect/engineer must review loads, thrust, bearings, connections, material specification, construction tolerances and complete building coordination. Independent IFC validity is not design approval; native Revit round-trip remains unverified |

## Next work (specified)

- Concentric or constant-normal band construction with explicit bearing limits and clash tests.
- Editable voussoir joints, tapered units and fabrication review, separate from structural approval.
- Calibrated reference drawings with rights, control dimensions and uncertainty before tracing.
- Per-project coordinate systems and named views; printable sheet scales and revision history.
- True Boolean union quantities and material mapping, with explicit measurement rules and professional quantity-surveyor review before estimating procurement.
