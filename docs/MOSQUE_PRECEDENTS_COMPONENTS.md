# Built mosque references and editable components

Updated 2026-12-12. Reference records: `source_backed`, editorial review pending. Geometry/workflow: `executable`, professional design review required. These statuses do not mean heritage replication, engineering validation or permission to build.

## Implemented workflow

- `/patterns#built-mosques`: ten documented mosques, searchable by words, country and spatial tradition. Accents and capitalization do not prevent matches. An empty result explains how to recover.
- Each record separates source observations, original design lessons, questions for the project team and the precise limits of its generated study. Existing licensed photographs retain creator, source, license and observed date. A missing photograph links to the original source; it does not borrow another monument's image.
- Load an original component study on demand. Inspect from above or in perspective, hide roofs, select an element by pointer or keyboard, and export visual geometry as GLB. Camera framing accounts for narrow screens; graphics resources are released on close.
- **Develop a study in Design Studio** opens `/design?precedent=<id>#building-geometry`. This opens a review; it does not replace stored work. The same library is available in the building editor.
- Review the proposed changes, load them into the editor, then explicitly Apply. Hall dimensions, wall/slab thickness, door dimensions, bay count, dome rise and observations are retained. Reference direction replaces the preset, roof, arrival choice and component settings.
- Unapplied changes can be discarded; the last applied change can be undone once. Save is explicit and device-local. Exports use the applied model; the interface explains when draft edits are not included.
- A linked reference ID and component settings survive editable JSON, local save/reload and project packaging. IFC records retain the reference ID. No new project database or authentication path is introduced.

## Architecture components

| Component | Implemented geometry | Boundaries |
| --- | --- | --- |
| Courtyard | Optional slab, adjustable 2–30 m depth; zero removes it | Original rectangular study; no site grading/drainage |
| Covered arrival | 2–8 m depth, bay grid, columns, arcade and spandrels | No engineered connections, lateral system or foundations |
| Interior column grid | 0–6 rows, round/octagonal/square sections, adjustable radius/half-width | Wall intersections and roof-light obstructions blocked; prayer-row/access coordination still required |
| Arcade | Segmental curve, angular pointed profile or straight lintel | Not a measured historic arch or structural analysis |
| Side-window screens | Square/diamond perforations, 2–8 cells per direction | Actual holes, not an applied texture; original patterns, not historic copies; no ventilation/safety rating |
| Roof lights | 0–4 rows × columns, circular voids through flat deck | No glazing, flashing, waterproofing, energy/daylight simulation |

Nine quick component recipes edit the draft only. Starting points are application dimensions, never inferred monument measurements. Unsupported roofs with roof lights, malformed imports and out-of-range values cannot replace the applied model.

## Reference coverage

| ID | Building | Primary source |
| --- | --- | --- |
| `kairouan` | Great Mosque of Kairouan, Tunisia | [UNESCO](https://whc.unesco.org/en/list/0499/) |
| `isfahan-jameh` | Jameh Mosque of Isfahan, Iran | [UNESCO](https://whc.unesco.org/en/list/1397) |
| `selimiye` | Selimiye Mosque, Türkiye | [UNESCO inscription decision](https://whc.unesco.org/en/decisions/4308) |
| `esrefoglu` | Eşrefoğlu Mosque, Türkiye | [UNESCO wooden hypostyle mosques](https://whc.unesco.org/en/list/1694) |
| `cordoba` | Mosque–Cathedral of Córdoba, Spain | [UNESCO](https://whc.unesco.org/en/activities/1319/) |
| `bagerhat` | Sixty Dome Mosque, Bangladesh | [UNESCO](https://whc.unesco.org/en/list/321) |
| `djenne` | Great Mosque of Djenné, Mali | [UNESCO Urban Heritage Atlas](https://whc.unesco.org/en/urban-heritage-atlas/djenne/) |
| `male-friday` | Malé Friday Mosque, Maldives | [UNESCO tentative-list record](https://whc.unesco.org/en/tentativelists/5812/) |
| `bait-ur-rouf` | Bait Ur Rouf Mosque, Bangladesh | [Aga Khan Award for Architecture](https://the.akdn/en/how-we-work/our-agencies/aga-khan-trust-culture/akaa/bait-ur-rouf-mosque) |
| `sancaklar` | Sancaklar Mosque, Türkiye | [Emre Arolat Architecture](https://emrearolat.com/project/sancaklar-mosque/) |

Sources observed 2026-12-12. Image metadata keeps its separately recorded date. The Maldives source is a tentative-list entry, not an inscription. Two records without separately licensed photographs (Selimiye and Sancaklar) use source links only. Facts are paraphrased; generated models are independent exercises and explicitly identify unimplemented monument features.

## Data and code map

- [Reference records](../apps/web/data/mosque-precedents.json)
- [Search, image identity and reference-to-draft handoff](../apps/web/lib/mosque-precedents.ts)
- [Renderer-neutral components, validation and solids](../apps/web/lib/parametric-building.ts)
- [Three.js geometry adapter](../apps/web/lib/building-three-geometry.ts)
- [IFC4 writer](../apps/web/lib/building-ifc.ts)
- [Reference library](../apps/web/components/mosque-precedent-library.tsx)
- [Component editor](../apps/web/components/building-component-editor.tsx)
- [Building studio](../apps/web/components/parametric-building-studio.tsx)
- [Regression tests](../tests/mosque-precedents.test.mjs)

The optional `components` and `precedentId` fields extend the existing building schema without changing its local key. Legacy records keep their prior default geometry. Import validation drops unknown fields. Screen profiles use positive-X extrusion in canonical Z-up coordinates; only the rendering adapter converts to Three.js Y-up. IFC uses the equivalent right-handed placement and `IfcPlate`. Roof lights retain `IfcOpeningElement` host relationships.

Floor-plan handoff intentionally carries hall, arrival, courtyard and **wall** openings only. Columns, roof openings and screens stay in the building study. Existing floor-plan work is never silently replaced; editors remain independent afterward.

## Test and review gates

| Gate | Coverage |
| --- | --- |
| Unit | Catalog IDs/provenance/image identity; combined accent-insensitive filtering; every recipe; malformed/bounded imports; legacy compatibility; immutable draft application; column clashes; lintel contact; finite solids and hole winding |
| Geometry integration | Actual Three.js mesh ray tests through square/diamond screens and roof lights; axis placement and bounds; floor-plan validation and roof-opening exclusion; IFC plates/voids/provenance |
| Independent IFC | Optional IfcOpenShell schema/EXPRESS and tessellation check for all ten recipes plus the original six presets; see QA report for actual version/result |
| Security / RLS | No remote writes or new shared data; bounded JSON/numerics/enums/notes; unknown fields removed; text rendered without HTML injection; existing STEP escaping retained. RLS not applicable to this local-only slice |
| Accessibility | Native labels and controls, visible focus, live result/error/save status, keyboard component selection, explicit apply/save states, non-WebGL plan/text alternatives; full assistive-technology review remains open |
| Mobile/web | Production-build browser checks at 1440, 390 and 320 px; no page overflow; on-demand geometry, source selection, apply/save/reload and error recovery. No native mobile client claim |
| Provenance | Every external record has source/date/rights/confidence/review; original paraphrases, exact linked images and source fallbacks; scholarly/heritage editorial review remains open |
| Professional | Site/qibla, access, fire, structural, MEP, drainage, envelope, material and cultural review required. No engineered safety or measured-replica claim |

```sh
node --test tests/mosque-precedents.test.mjs tests/parametric-building.test.mjs
# Optional independent validation in a separate environment with ifcopenshell + pytest:
IFC_VALIDATION_PYTHON=/path/to/venv/bin/python node --test tests/mosque-precedents.test.mjs tests/parametric-building.test.mjs
```

## Next architecture slices (specified, not implemented)

1. **Surveyed reference drawings:** acquire rights and scale/evidence metadata per drawing; require a verified control dimension before any trace becomes dimensioned geometry. Acceptance: no scale from uncalibrated photographs; tests cover missing/contradictory measurements and rights gates.
2. **Four-iwan court topology:** distinct qibla/entry/lateral thresholds, editable orientations, portal/vault primitives and circulation. Acceptance: actual four-sided topology, no generic arcade presented as four iwans; manifold/IFC and mobile tests.
3. **Central-dome support studies:** explicit support rings, piers, transition zones and openings. Acceptance: geometry contact/clash checks and support provenance; engineering approval remains separate from visual fit.
4. **Timber hypostyle assembly:** posts, capitals, beams, joints and replaceable craft components with member IDs. Acceptance: section/quantity consistency and joinery/source review, no inferred species/grade/capacity.
5. **Brick multi-dome bay system:** editable bay matrices, dome/shell connections and clerestory choices. Acceptance: unique host relationships, closed meshes and independent IFC checks across extreme valid dimensions.
6. **Landscape arrival:** survey-linked grade, retaining zones and accessible route alternatives. Acceptance: units/datum explicit, unresolved slope/drainage checks visible; no simulated geotechnical approval.
7. **Screen maker workflow:** aperture set-out, edge frames, thickness and panel IDs, reversible geometry choices and fabrication export review. Acceptance: no overlapping holes, minimum ligaments as user inputs, source/license metadata for imported patterns.
8. **Coordinated room program:** bidirectional room/component links with previewed diffs and conflict resolution. Acceptance: no silent floor-plan replacement or stale opening hosts; tests preserve independent edits.
