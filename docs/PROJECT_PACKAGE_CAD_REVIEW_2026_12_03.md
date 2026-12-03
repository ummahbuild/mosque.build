# CAD-aware project backup review — 2026-12-03

Status: **executable**. Related to #71 (portable packages) and #30 (responsive workflow QA); this is a bounded protection for existing project packages, not the complete digital-twin package feature.

## Reproduced defect

The general project-package validator accepted a CAD section with malformed geometry, unsupported schema, incomplete history or broken undo/redo documents. The project data manager validated the brief and action plan separately, but wrote CAD records without the checks used by the floor-plan editor. A package could therefore replace a usable saved model with one that immediately required recovery.

Regression fixtures demonstrate that the envelope-only validator accepts all 15 invalid CAD cases. The application review now rejects them before a restore preview or any storage read/write at commit.

## Implementation

- A shared application-level package review combines the existing envelope checks, brief validation, action-plan validation and CAD recovery/geometry validation.
- Package preview, final restore and backup export use this review. Handoff serialization uses the same boundary.
- CAD sections must contain a committed model and complete undo/redo history. Standalone model files are directed to the floor-plan editor's import flow.
- Recognized legacy CAD layouts require explicit repair in the editor. Package review does not silently migrate geometry or normalize saved history.
- Invalid CAD errors link directly to the saved floor-plan editor. Exact original-record recovery downloads remain available.
- Restore preview and completion messages use singular wording when exactly one section is included or restored.
- Valid packages preserve geometry, IDs, history, selection and unrelated sections. Existing stale-snapshot detection and write-failure rollback remain in place.

## Review boundaries

- This adds semantic validation for CAD and reuses the existing brief/action-plan checks. Other planning sections retain envelope and bounded JSON checks; they are not all semantically certified.
- No cryptographic checksums, archive handling, cloud transfers, publication or separate-project restore are added. Those parts of #71 remain specified.
- Domain data remains renderer-neutral. Passing validation does not establish survey accuracy, compliance or construction readiness.

## Acceptance and testing

- Unit: unsupported/null/incomplete CAD, pending revisions, stale room areas, invalid opening geometry, collisions, broken undo/redo history and legacy-layout rejection.
- Integration: full-history package round-trip, valid stacked openings, revalidation at commit, stale-preview conflict, partial-package preservation, rollback, original-text recovery and shared export wiring.
- Security/RLS: rejected packages perform no storage writes; prototype/depth/size guards remain. No authentication, API, database or shared-project storage changes; RLS is not applicable to this local-only change.
- Accessibility: existing alert semantics and review focus retained; CAD errors offer a labeled link to the editor. Browser keyboard/mobile checks are recorded below.
- Mobile/web parity: browser viewport checks; physical device, virtual keyboard and installed standalone certification remain outside this slice.
- Source/provenance: synthetic fixtures and existing repository legacy fixture only; no external factual records added.
- Professional review: CAD remains conceptual and requires qualified review. No new engineering, permit, pricing or religious claims.

## Verification

- 71 focused tests passed, including 24 new regressions.
- Full test suite: 1,178 passed, one existing optional IFC skip (1,179 total).
- Production build and TypeScript passed (101 prerendered pages), including the final wording-only rebuild. No standalone lint script is configured.
- Validation, privacy scan and `git diff --check` passed.
- Browser: restored a synthetic valid package through explicit review and keyboard confirmation; automatic workspace reload showed one saved section. A package with damaged undo history then showed an alert and no restore action.
- The error's editor link opened the preserved revision 1 (seven walls, one opening). Undo revealed the fixture's earlier wall name at revision 0; redo and reload returned to revision 1. No recovery state or data loss occurred.
- At 320/390/768/1,024/1,440 px, the error and page had no horizontal overflow. Recovery-link height was 46.5 px; keyboard focus used a visible 3 px outline. Valid-package review received focus before confirmation.
- Final-build preview shows “1 included section”; cancelling returns focus to the package chooser without changing the saved model.
- No browser console warnings/errors recorded in the tested flow. No API or backend participates in this local restore. Exact-byte preservation, export serialization, stale conflicts and failed-write rollback were exercised in automated tests.
- Evidence: [mobile rejection](qa/2026-12-03/package-cad-error-390.jpg), [desktop rejection](qa/2026-12-03/package-cad-error-1024.jpg).
