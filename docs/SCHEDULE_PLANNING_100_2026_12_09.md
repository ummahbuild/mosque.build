# Construction schedule: 100 improvements

Date: 2026-12-09. Status: `executable` after the validation below; not a claim that the full product or a construction programme is `production_ready`.

This batch improves the existing schedule used in `/construction` and `/my-project`. The 100 items below are bounded behaviors and UX corrections, not 100 independent applications. Related issues: [#23](https://github.com/ummahbuild/mosque.build/issues/23), [#26](https://github.com/ummahbuild/mosque.build/issues/26), [#30](https://github.com/ummahbuild/mosque.build/issues/30). These broader issues remain open.

## Acceptance ledger

Each item is implemented in `apps/web/lib/schedule-planning-tools.ts`, `apps/web/components/project-schedule-planner.tsx`, its scoped stylesheet, or the completion command in `apps/web/lib/project-schedule.ts`.

### Find the right work

1. Search activity names, phases, roles, notes, evidence and identifiers together.
2. Ignore leading/trailing search whitespace and search case.
3. Filter by the actual phases present in the schedule.
4. Filter by responsible role, including unassigned work.
5. Filter to activities with review findings.
6. Filter to overdue unfinished activities.
7. Filter to unfinished activities finishing today through the next seven days.
8. Filter to explicit or dependency-blocked activities.
9. Filter to missing or reversed date ranges.
10. Filter to activities without an accountable role.

### Organize a long schedule

11. Sort by start date.
12. Sort by finish date.
13. Sort by activity name.
14. Sort by project phase.
15. Sort by responsible role.
16. Sort by lowest reported progress.
17. Restore original activity order without rewriting saved data.
18. Place undated records after dated records when sorting dates.
19. Clear all search/filter/sort settings in one action.
20. Announce the number of matching activities against the whole schedule.

### Edit comfortably on phones

21. Show activity cards by default, avoiding a mandatory wide timeline.
22. Let users switch between cards and the shared-scale timeline.
23. Wrap long activity names and role text in cards instead of truncating them.
24. Explain when the current editor selection is hidden by filters.
25. Offer a direct action to reveal that selected activity.
26. Move keyboard focus to the editor heading after choosing an activity.
27. Create new activities with unknown dates instead of inventing baseline-day dates.
28. Carry the selected phase filter into a newly added activity.
29. Carry the selected role filter into a newly added activity.
30. Suggest existing phase names while editing.

### Reuse and remove work safely

31. Suggest existing responsible roles while editing.
32. Duplicate an activity beside its source with dates, notes and dependencies intact.
33. Clear progress, completed status and evidence on duplicates.
34. Reject duplicate/empty/oversized copy identifiers and bound copied names.
35. Enforce the 200-activity limit when copying, with a visible explanation.
36. Require an inline confirmation before removing an activity.
37. Show how many downstream activities may be affected by removal.
38. Reopen completed downstream activities for review after a prerequisite is removed.
39. Undo the last duplication, restoring the prior selection and schedule.
40. Undo the last applied date shift.

### Preview date changes

41. Shift only the selected unfinished activity.
42. Shift all filtered unfinished activities.
43. Optionally include all downstream activities, including hidden ones.
44. Allow downstream inclusion to be turned off explicitly.
45. Show before/after start and finish dates for every proposed change.
46. Support both earlier and later calendar-day shifts.
47. Reject zero, fractional, nonfinite and shifts beyond ±3,650 days.
48. Reject an entire shift if an affected unfinished activity has invalid dates.
49. Preserve completed activities and their evidence during shifts.
50. Explain why a completed-only selection cannot be shifted.

### Keep changes reviewable

51. Block shifts when prerequisites are missing or circular.
52. Reject date shifts outside the supported calendar instead of saving broken dates.
53. Preserve inclusive calendar duration across month, year and leap-day transitions.
54. Keep the baseline date and captured baseline records unchanged by a shift.
55. Invalidate previews when selection, filters or shift options change.
56. Reject application of a preview made against a different working revision.
57. Cancel a preview without changing any schedule records.
58. Show review findings for the proposed shifted activities before applying.
59. Reopen ready-for-review activities when their dates are shifted.
60. Disable shift preview/application while working changes are unsaved or conflicted.

### Review planning gaps

61. Provide a consolidated review panel with links to affected activities.
62. Identify unnamed activities in the review panel.
63. Identify activities without a phase.
64. Identify activities without a responsible role.
65. Identify missing and reversed date ranges.
66. Identify missing/self-referencing prerequisites and dependency cycles.
67. Flag activities starting on or before a prerequisite’s finish; never move them automatically.
68. Flag completion records without adequate progress, dates, role, evidence or prerequisites.
69. Flag inconsistent status/progress combinations without turning 100% input into certification.
70. Link overdue findings to their affected activity editor.

### Coordinate people and dependencies

71. Use the device’s local calendar date for schedule review instead of the UTC day.
72. Refresh the review date at minute intervals and when the window regains focus.
73. Summarize total/open activities for each accountable role.
74. Summarize planned calendar days for unfinished activities by role.
75. Count inclusive overlapping date pairs within each role.
76. Explain that overlapping role assignments do not prove a staffing shortage.
77. Navigate directly from a blocker to its prerequisite editor.
78. Inspect and navigate all downstream activities.
79. Disable cycle-producing dependency options and explain why they are unavailable.
80. Search prerequisite names/phases within long activity lists.

### Export useful handoffs

81. Download a spreadsheet CSV with dates, duration, roles, dependencies, evidence and notes.
82. Choose all activities or filtered activities for CSV and calendar exports.
83. Neutralize formula-like spreadsheet cells, including whitespace/control-character prefixes.
84. Quote embedded commas, newlines and quotation marks in CSV values.
85. Download an all-day `.ics` planning calendar without reminders or busy-time reservations.
86. Convert inclusive planner finishes to exclusive calendar end dates.
87. Report calendar omissions for undated, reversed or unsupported date ranges.
88. Escape calendar content/identifiers and fold UTF-8 lines without splitting characters.
89. Keep JSON backup complete even when display/export filters are active.
90. Report download requests and failures honestly rather than claiming confirmed file delivery.

### Recovery, integration and accessibility

91. Require an explicit discard choice before reloading unsaved working changes; offer export and cancel.
92. Detect a changed storage record immediately after a failed save and pause editing.
93. Ignore unrelated browser storage events rather than incorrectly flagging schedule conflicts.
94. Give the reported-progress slider an explicit accessible name.
95. Present rejected actions as alerts and repeat the message beside the editor/shift controls.
96. Repair the construction cockpit’s `#project-schedule-title` destination.
97. Add a schedule-only print layout that omits editing controls and unrelated modules.
98. Reopen completed records when their name, phase, dates, role, evidence or dependencies change.
99. Link directly to the baseline review panel and project backup/recovery tools.
100. Extend visible focus treatment to disclosure summaries, links and scrollable schedule regions.

## Validation and review gates

- **Unit:** `tests/schedule-planning-tools.test.mjs` exercises filters, sorting, review findings, workload, graph traversal, copy/remove, preview/commit, complete-record edits, calendar dates, spreadsheet injection, escaping and Unicode folding.
- **Integration:** preview → guarded local write → reload and stale-write preservation; existing schedule and baseline suites retained. Browser flow covers local persistence, dependent activity navigation, copy/undo, shift preview/apply, reload and actual file downloads.
- **Security:** no database/API/auth changes. Existing optimistic storage check remains mandatory. New CSV/calendar exports treat user text as data. RLS tests are not applicable to this device-local feature; shared data still requires verified RLS before implementation.
- **Accessibility:** semantic buttons/labels, named slider, disclosure controls, focusable editor heading, alert/status messages, conflict explanations and visible focus. Full assistive-technology certification remains a human review gate.
- **Mobile/web:** representative 320, 390, 768, 1024 and 1440 px browser checks. Native mobile and installed standalone mode are not certified by browser viewport testing.
- **Provenance:** no new external factual data, prices, permits or religious content. Browser evidence uses a synthetic example schedule and fictitious role/evidence text.
- **Professional:** calendar dates include weekends and holidays; no productivity, resource-leveling, critical-path, safety, legal completion or contract-time certification. Overlapping prerequisites are review prompts. Qualified project-controls/professional review remains required.
- **Print/calendar clients:** print rules are code-reviewed; physical printing and import behavior in every calendar/spreadsheet product require separate human checks. Calendar reimports can duplicate events.

## Follow-up development plan

1. Associate schedule activities with quantity/cost revisions through explicit user-reviewed links, never inferred certified progress.
2. Add optional working calendars only after holiday provenance and local exceptions are modeled; keep original calendar dates portable.
3. Add critical-path analysis with explicit dependency types, lag, constraints and professional-review fixtures.
4. Extend undo into a bounded, versioned command history shared with baseline and project-package recovery.
5. Complete the remaining cross-device and assistive-technology matrix in issues #26 and #30.

## Executed release evidence

- `pnpm test`: **1,398 passed, 1 existing optional IFC skip**, 1,399 total; 110 new regression tests.
- `pnpm web:build`: production build and TypeScript passed; 101 static pages generated. No lint script is configured in this repository.
- `pnpm validate`: 63 frames, 6,315 normalized features and 20 public routes passed.
- `pnpm privacy:scan` and `git diff --check`: passed.
- Local production build on port 3344: example schedule → search → prerequisite navigation → blocked completion → supported completion → duplicate → undo → date preview/apply → reload; dates and evidence remained consistent.
- Actual CSV and ICS downloads each contained eight dated activities, preserved the shifted start and the untouched completed record, included the planning boundary and contained no calendar alarms. A later undated ninth activity was visibly marked as needing dates.
- Remove confirmation and undo restored that ninth activity. The mobile timeline responded to ArrowRight (40 px scroll) and showed a 3 px keyboard focus outline.
- Updating completion evidence in My project reopened its review status. The other Construction tab immediately paused edits and offered download/reload; reload loaded the revised record. Both routes share the guarded existing local record.
- Final responsive checks on My project at 320/390/768/1024/1440 px: document width equaled viewport width and schedule scroll width equaled its container width. Construction also passed these widths before the final filter-disclosure adjustment; its final 390 px layout was visually inspected.
- Browser warning/error logs were empty in both exercised tabs.
- Browser audit also corrected the layout-toggle selected colors, collapsed advanced filters, added an empty prerequisite-search explanation and kept focused headings clear of the sticky navigation.

Screenshots (synthetic local data): [mobile cards](qa/2026-12-09/schedule-cards-390.jpg), [desktop shift preview](qa/2026-12-09/schedule-shift-1440.jpg).
