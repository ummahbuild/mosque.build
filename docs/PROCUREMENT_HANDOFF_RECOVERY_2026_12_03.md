# Marketplace brief review and recovery — 2026-12-03

Status: **executable**. This release hardens the existing local planning workflow; it does not certify supplier records, prices, availability, professional suitability or shared-data authorization.

## Problems and resulting behavior

1. Incoming sourcing briefs were loaded into memory and deleted before they were saved. Reloading lost the handoff. Incoming briefs now remain queued until a user reviews and applies them, and the receiving plan is saved before clearing the pending copy.
2. A handoff could silently replace existing quantities and requirements. The review shows current and incoming scope, explains which fields will change, and offers **Use incoming brief**, **Keep current brief**, and an export of the current brief. Delivery geography, supplier records and comparison selections are retained.
3. An imported requirements-only brief could not be exported without selecting a supplier. Quantities or requirements now enable scope export with zero supplier records, preserving the distinction between a requirement and a sourced record.
4. Storage exceptions were swallowed. Failed edits stay visible with retry and a full draft recovery download. The recovery file includes comparison selections and marketplace region even when a scope brief has no requirements. A browser unload warning is installed while edits are unsaved.
5. Stale tabs could overwrite newer sourcing work. Save, apply and dismiss operations check the original records. A newer pending copy is never deliberately removed. These are optimistic local checks, not transactional multi-user coordination.
6. Corrupt saved plans no longer silently become empty editable drafts. Recovery guidance preserves the original. Malformed incoming data is reported separately, leaving a valid existing plan usable.
7. Saved IDs are deduplicated and filtered against real repository records; comparisons are bounded to three. Prototype property names such as `constructor` or `__proto__` cannot select a bogus marketplace region. Unknown incoming categories fall back to All.
8. The Marketplace comparison used the book catalog's global `.compareTray` class. Navigating from the library retained its CSS and made the Marketplace table a fixed overlay that covered mobile controls. The Marketplace now uses a distinct `procurementCompareTray` class and local styles.
9. The Marketplace region selector caused a 9 px page overflow at 768 px. Its header now stacks at tablet widths. The comparison has a labeled, keyboard-focusable horizontal scroll container and only the columns actually selected.
10. Empty source-search results explain that users can still export requirements. Empty export actions explain what to add. Downloads keep their object URLs alive until after the click and say “download requested.”

Related scope: partial progress toward [#23 scoped UI styles](https://github.com/ummahbuild/mosque.build/issues/23) and [#30 responsive workflow QA](https://github.com/ummahbuild/mosque.build/issues/30). Neither broader issue is completed by this fix.

## Validation and review gates

- **Unit/integration:** 39 tests in `tests/procurement-draft.test.mjs` cover legacy/invalid records, ID cleanup, prototype region names, encoded platform searches, pending review, apply/reload, failed saves, stale data, failed cleanup, new incoming copies during save, dismissal, empty/requirements-only export, provenance retention and the cross-route CSS collision. Existing interior handoff and procurement source checks now follow the extracted helper and explicit review flow.
- **Regression:** `pnpm test` — 1,252 passed, one existing optional IFC skip, 1,253 total.
- **Build/type checks:** `pnpm web:build` including TypeScript and 101 static pages. Standalone `tsc --noEmit` also passed before the final CSS-only correction. No configured lint script exists.
- **Repository gates:** `pnpm validate`, `pnpm privacy:scan`, `git diff --check`.
- **Browser integration:** isolated local production build. A requirements-only JSON download contained the entered quantity, requirements and geography with zero supplier records. A real library request (12 requested, 5 held) produced a pending `7 × Community workbook` handoff. The existing scope remained unchanged before review; the pending review survived reload; keyboard confirmation saved the new fields; reload retained them and removed the pending review. The existing geography remained present. A second incoming brief was dismissed with Keep current brief; reload preserved the current scope and removed the review.
- **Recovery:** real two-tab edits. A stale tab retained its unsaved revision with an alert; reloading the first tab retained the newer saved scope. The downloaded recovery JSON contained the unsaved quantity, three comparison IDs and `gb` marketplace region.
- **Accessibility:** Enter applies the reviewed handoff; visible 3 px focus outlines; handoff/recovery buttons measured 44 px; comparison region accepts keyboard focus and ArrowRight scrolls horizontally. Manual checks, not complete screen-reader certification.
- **Responsive:** browser checks at 320, 390, 768, 1,024 and 1,440 px. No page overflow after the tablet fix. The library-to-Marketplace navigation is also checked to ensure the comparison remains in normal document flow.
- **Console:** no browser warnings or errors were returned for the tested flows.
- **Security/RLS:** injected storage tests cover quota/read/cleanup failures and stale records. No database, authentication, API, RLS or environment changes. Shared project authorization remains outside this local-only change.
- **Sources/professional review:** source records remain unchanged; exported records preserve their source URL and observation date. No new external factual records or approval claims. Existing content, commercial and professional review boundaries remain in place.

Evidence: [mobile handoff review](qa/2026-12-03/procurement-handoff-390.jpg), [desktop stale-tab recovery](qa/2026-12-03/procurement-recovery-1280.jpg).

## Limits

Browser storage is device-local. The unload warning does not intercept every internal client-side navigation; export unsaved work before leaving. Recovery JSON is a preservation artifact, not a new one-click standalone import feature. Storage-denied/quota and malformed-record cases are tested through injected storage ports; browser checks use real UI edits, navigation, reload and downloads. Installed standalone and physical-device testing are not certified. Sourcing review does not create a quote, order, supplier commitment or purchase.
