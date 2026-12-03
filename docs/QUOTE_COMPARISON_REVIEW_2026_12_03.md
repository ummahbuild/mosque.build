# Quote comparison validation and recovery — 2026-12-03

Status: **executable**. This is a local calculator and evidence-register fix, not financial advice, verification of an offer, or approval to order.

## Corrected behavior

- Invalid/non-finite components previously disappeared from the total, while quote completeness could accept them. Invalid amounts now produce **Check amounts** and prevent saving/exporting an invalid quote. No partial total is presented as a complete total.
- At the existing supported two-decimal input precision, totals are calculated in integer hundredths before conversion back to a displayed number. The calculator does not implement currency-specific decimal precision or exchange rates. This limit is now visible beside the inputs; optional blanks explicitly count as zero. Each component is bounded to 1,000,000,000,000 to keep arithmetic within safe integer precision.
- Currency entry requires three letters; comparison trims whitespace and ignores case. This is a syntax check, not an ISO currency registry or currency conversion service. Users must verify the code against their source document.
- Received/observed and optional validity dates must be real calendar dates. A stated validity date cannot precede the observed date. Saved cards show a notice after the stated date passes; the app does not infer availability or automatically change approval state.
- Failed additions previously cleared the form and replaced the save error with success copy. The list and form now update only after storage succeeds. A failed save keeps the entered quote; **Reload saved comparison** refreshes the saved list without clearing that form, allowing a reviewed retry after another tab changes the data.
- Failed deletions retain the displayed saved list. Stale tabs cannot knowingly replace a newer comparison. This is an optimistic browser-storage check, not transactional multi-user synchronization.
- Malformed saved arrays, incomplete evidence, duplicate IDs, invalid amounts/dates and more than six records are preserved for recovery instead of silently filtering or truncating the comparison. Recovery links to original records in My project.
- The six-quote limit is checked in both UI and save boundary, and its explanation tells users how to make room while keeping their form. Text fields match bounded storage validation.
- Source type is shown on saved cards. Exports retain source, observation date, geography, currency, maturity, confidence, exclusions, reviewer and review state. Downloads keep their object URLs alive after the click and use “download requested” copy.
- Mobile fields, totals, long text and recovery actions wrap within the available width; focus is visible and controls use the touch-target sizes below.

## Tests and evidence

| Gate | Evidence |
| --- | --- |
| Unit/integration | `node --test tests/landed-cost.test.mjs tests/quote-comparison-recovery.test.mjs`: **40 passed**. Decimal arithmetic, invalid/tiny fractional/negative/non-finite/oversized amounts, calendar dates, inclusive validity date, currency syntax/comparison, required provenance, preserved corrupt arrays, duplicate IDs, six/seven records, quota failures/retry, deletion failure, stale saves and export metadata. |
| Full regression | `pnpm test`: **1,288 passed, one existing optional IFC skip**, 1,289 total. |
| Build and types | `pnpm web:build` passed, including TypeScript and 101 static pages; standalone `tsc --noEmit` also passed. There is no configured lint script. |
| Repository | `pnpm validate` — 63 frames, 6,315 normalized features, 20 public routes; `pnpm privacy:scan`; `git diff --check`. |
| Browser input validation | Isolated local production build. Two-letter currency and a validity date before the observed date could not save. A 0.001 optional component produced Check amounts and native step validation. Valid 0.10 + 0.20 saved as 0.3 and survived reload. Dates were committed with native keyboard interaction. |
| Browser recovery | Tab A deleted a quote after Tab B loaded it. B's attempt to add a complete quote showed a conflict and retained all entered fields. Reload saved comparison refreshed B's list without changing its label/base amount; keyboard retry saved successfully and cleared the form only afterward. |
| Limit and currencies | Added six synthetic quotes through the UI. Seventh-add button was disabled with a concrete explanation. Mixed GBP/USD quotes displayed the no-ranking/no-conversion notice. |
| Actual exports | Downloaded and parsed JSON: first file had one USD quote with total 0.3; second had six quotes, `currencyComparable:false`, correct entered totals and complete source metadata. All evidence was synthetic; no real offer was created. |
| Accessibility | Native required/pattern/min/max/step constraints; labeled amounts and limit help; live status/alert feedback; Enter submits; Tab reaches the retained form with a visible 3 px outline; recovery action is at least 44 px high. Manual checks, not full screen-reader certification. |
| Responsive | Browser widths 320, 390, 768, 1,024 and 1,440 px: no document horizontal overflow. Screenshots show the 390 px conflict state and mixed-currency comparison. Physical devices and installed standalone mode are not certified. |
| Runtime | No console errors or warnings returned for the tested flows. |
| Security/RLS | Denied reads, quota/write failures, stale records and malformed imports covered through injected storage ports. No database, API, authentication, RLS or environment changes. |
| Source/professional gates | Existing external supplier records remain unchanged. This work adds no prices, offers, tax rules, exchange rates, availability or professional approvals. Supplier identity and commercial/technical suitability still require accountable human review; approval state remains user-entered project-team evidence. |

Screenshots: [mobile conflict recovery](qa/2026-12-03/quote-recovery-390.jpg), [mobile mixed-currency comparison](qa/2026-12-03/quote-comparison-390.jpg).

Related: partial responsive workflow coverage for [#30](https://github.com/ummahbuild/mosque.build/issues/30). This does not complete all device-level QA.

## Limits

The app preserves old records that fail the stricter validation; it does not silently repair them. A record with more than two decimal places requires source review and recovery, rather than rounding the offer. The form remains in memory after failure but is not an autosaved draft: a full page reload/navigation can discard it. The in-workspace reload action explicitly preserves it. No cloud synchronization or new standalone quote-import feature is included.
