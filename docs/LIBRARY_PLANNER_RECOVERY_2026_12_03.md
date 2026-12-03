# Library planner recovery and catalog integration — 2026-12-03

Status: **executable**, verified for the local browser workflows below. This change does not promote the catalog, its religious content, or its procurement candidates to reviewed/approved status.

## User flow and fixes

`/waqf-library` → add a catalog candidate or community need → record requested/held copies → filter inventory/review needs → export a plan or send unmet quantities to `/marketplace`.

- A failed browser save previously updated the displayed plan and could be followed by a success message. Changes now remain visible with a persistent alert, retry and an export of the in-memory draft. A browser unload warning is registered while saving has failed.
- Before saving, compare the current stored record with the record originally read/last saved. A stale tab cannot knowingly replace a newer plan. This is a local optimistic check, not transactional multi-user synchronization.
- Invalid JSON, an unsupported schema or an over-limit saved plan no longer silently becomes a new editable empty plan. Its original record remains untouched; retry and My project recovery are offered.
- Both the manual planner and bookstore use the existing 200-need limit. The manual form and templates explain why adding is unavailable at the limit. Catalog additions pass through the same read/save boundary instead of bypassing it.
- Successful catalog additions refresh the planner below without reloading. An unsaved planner draft is preserved when a catalog change arrives; its message explains exporting and comparing.
- Native required/min/max/step validation rejects fractional or out-of-range new copy counts. Existing inventory edits validate on blur. Persisted counts must be finite integers; legacy fractional counts are bounded to whole copies by the existing normalization boundary.
- Text inputs match the existing saved-field length limits, and searches trim surrounding whitespace.
- CSV cells quote embedded quotes/newlines and neutralize spreadsheet formula prefixes, including leading whitespace/control characters.
- Sourcing only contains unmet quantities. If the handoff cannot be written, the Marketplace link stays on the planner with an actionable error. No-gap actions explain their unavailable state.
- Download URLs remain alive briefly after the click. Download copy describes a request rather than claiming a completed download.
- Recovery controls and empty-state actions have visible keyboard focus and 44 px minimum height. Mobile view buttons wrap; long card text and review badges cannot force horizontal overflow.

## Verification

| Gate | Evidence |
| --- | --- |
| Unit and integration | `node --test tests/knowledge-library*.test.mjs tests/waqf*.test.mjs`: 52 passed. Covers denied reads, corrupt/oversized records, quota failures/retry, stale saves, 200/201 boundaries, numeric limits, filters, CSV injection and sourcing exceptions/no-gap behavior. |
| Full regression | `pnpm test`: **1,213 passed, 1 existing optional IFC skip**, 1,214 total. |
| TypeScript/build | `pnpm web:build` passed, including TypeScript and 101 generated pages. Earlier standalone `tsc --noEmit` also passed. |
| Repository | `pnpm validate`: 63 frames, 6,315 normalized features, 20 public routes. `pnpm privacy:scan` and `git diff --check` passed. There is no configured lint script. |
| Browser integration | Production build on an isolated localhost port. Added a synthetic class-workbook need with 12 requested/4 held; rejected 1.5 requested and 10,001 held; changed held count to 5; reload retained it. Marketplace received `7 × Community class workbook` and the verification notes. |
| Catalog integration | Adding an existing catalog candidate immediately displayed the second need and retained its scholarly-review-required state. |
| Recovery integration | Two tabs started from the same record. Tab A saved “Library committee”; Tab B retained “Unsaved collection team” with a conflict alert. Retry did not overwrite A; reload in A confirmed its value. The actual exported JSON from B contained B’s unsaved role and both needs. |
| Accessibility | Keyboard Enter submits the form; invalid numbers expose native validation; recovery alert uses `role=alert`; Tab focuses the export recovery action with a 3 px visible outline; buttons measured 44 px high. Manual checks, not a full screen-reader certification. |
| Mobile/web parity | Browser widths 320, 390, 768, 1,024 and 1,440 px: document and planner widths matched the viewport without horizontal overflow. No installed standalone app or physical-device certification. |
| Runtime | No browser console errors or warnings in the exercised library, conflict or Marketplace flows. |
| Security/RLS | CSV injection and storage preservation covered. No server, authentication, database or RLS changes; shared-data authorization is outside this local-only change. |
| Provenance/review | Catalog source records and religious/procurement review labels unchanged. No new external factual records, prices, availability or approval claims. Existing scholarly/legal review gates remain required. |

Browser evidence: [390 px conflict recovery](qa/2026-12-03/library-conflict-390.jpg).

## Limits and follow-up

Browser data remains device-local. Users must export before leaving an unsaved draft; the unload warning does not intercept every internal client-side link. Corrupt records are preserved for recovery rather than automatically repaired. Storage-denied/quota cases and the 200/201 boundary were tested with injected storage ports; the browser exercise used a real cross-tab conflict and a real recovery download. No claims of full browser-storage concurrency or blanket validation of every imported project section are made.
