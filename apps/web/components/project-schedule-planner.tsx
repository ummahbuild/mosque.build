"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import {createBaselineSchedule, durationDays, patchScheduleTask, scheduleBounds, scheduleGaps, scheduleStatuses, scheduleSummary, taskBlockers, type ScheduleState, type ScheduleTask} from "@/lib/project-schedule";
import {readScheduleStorage, writeScheduleStorage, SCHEDULE_STORAGE_KEY, type ScheduleRead} from "@/lib/project-schedule-storage";
import {applyScheduleShift, downstreamTaskIds, duplicateScheduleTask, EMPTY_SCHEDULE_QUERY, localScheduleDay, previewScheduleShift, removeScheduleTask, roleWorkload, scheduleCalendar, scheduleCsv, scheduleIssues, selectScheduleTasks, SCHEDULE_BOUNDARY, type ScheduleQuery, type ScheduleShift} from "@/lib/schedule-planning-tools";
import "./project-schedule-planner.css";

function downloadText(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const label = (task: ScheduleTask) => task.name || "Untitled activity";

export function ProjectSchedulePlanner() {
  const [state, setState] = useState<ScheduleState | null>(null);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState<ScheduleQuery>({...EMPTY_SCHEDULE_QUERY});
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState(false);
  const [loaded, setLoaded] = useState<ScheduleRead | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [undo, setUndo] = useState<{state: ScheduleState; selected: string} | null>(null);
  const [view, setView] = useState<"cards" | "timeline">("cards");
  const [today, setToday] = useState(localScheduleDay);
  const [shiftDays, setShiftDays] = useState("7");
  const [includeDependents, setIncludeDependents] = useState(true);
  const [preview, setPreview] = useState<ScheduleShift | null>(null);
  const [shiftScope, setShiftScope] = useState("selected");
  const [removing, setRemoving] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
  const [exportScope, setExportScope] = useState("all");
  const [dependencySearch, setDependencySearch] = useState("");
  const snapshot = useRef<string | null | undefined>(undefined);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const hasUnsaved = useRef(false);
  hasUnsaved.current = unsaved;

  const reload = () => {
    const result = readScheduleStorage({getItem: key => localStorage.getItem(key)});
    snapshot.current = result.raw; setLoaded(result); setState(result.state);
    setSelected(result.state?.tasks[0]?.id ?? ""); setUnsaved(false); setConflict(false);
    setActionError(false); setUndo(null); setPreview(null); setRemoving(false); setConfirmReload(false); setMessage(result.message);
  };
  useEffect(() => {
    reload();
    const changed = (event: Event) => {
      if (event instanceof StorageEvent && event.key !== null && event.key !== SCHEDULE_STORAGE_KEY) return;
      try {if (localStorage.getItem(SCHEDULE_STORAGE_KEY) !== snapshot.current) {setConflict(true); setPreview(null); setMessage("A newer saved schedule is available. Download any working changes before reloading.");}}
      catch {setConflict(true); setMessage("Storage is unavailable. Download your working copy before leaving.");}
    };
    const tick = () => setToday(localScheduleDay());
    const finishPrint = () => document.body.removeAttribute("data-schedule-print");
    addEventListener("afterprint", finishPrint);
    const timer = window.setInterval(tick, 60_000);
    addEventListener("storage", changed); addEventListener("mosque-build:project-change", changed); addEventListener("focus", tick);
    return () => {finishPrint(); removeEventListener("afterprint", finishPrint); clearInterval(timer); removeEventListener("storage", changed); removeEventListener("mosque-build:project-change", changed); removeEventListener("focus", tick);};
  }, []);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {event.preventDefault(); event.returnValue = "";};
    addEventListener("beforeunload", warn); return () => removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const save = (next: ScheduleState, notice = "Schedule saved on this device.") => {
    const value = {...next, updatedAt: new Date().toISOString()}; setActionError(false); setState(value); setPreview(null);
    try {
      snapshot.current = writeScheduleStorage(localStorage, snapshot.current, value);
      setLoaded({kind: "ready", raw: snapshot.current, state: value, message: ""}); setUnsaved(false); setMessage(notice);
      dispatchEvent(new Event("mosque-build:project-change")); return true;
    } catch (error) {
      setUnsaved(true);
      try {if (localStorage.getItem(SCHEDULE_STORAGE_KEY) !== snapshot.current) setConflict(true);} catch {setConflict(true);}
      setMessage(error instanceof Error ? error.message : "This browser could not save the schedule. Download your working copy."); return false;
    }
  };
  const reportError = (error: unknown) => {setActionError(true); setMessage(error instanceof Error ? error.message : "The action could not be completed. Your work is still available.");};
  const tasks = state?.tasks ?? [];
  const summary = useMemo(() => scheduleSummary(tasks, today), [tasks, today]);
  const issues = useMemo(() => scheduleIssues(tasks, today), [tasks, today]);
  const visible = useMemo(() => selectScheduleTasks(tasks, query, today), [tasks, query, today]);
  const workload = useMemo(() => roleWorkload(tasks), [tasks]);
  const active = tasks.find(task => task.id === selected);
  const bounds = scheduleBounds(tasks);
  const totalDays = bounds.start && bounds.finish ? durationDays(bounds) : 1;
  const setFilter = (patch: Partial<ScheduleQuery>) => {setQuery(current => ({...current, ...patch})); setPreview(null);};
  const resetFilters = () => {setQuery({...EMPTY_SCHEDULE_QUERY}); setPreview(null);};
  const select = (id: string, focus = false) => {
    setSelected(id); setRemoving(false); setPreview(null); setDependencySearch("");
    if (focus) requestAnimationFrame(() => editorHeading.current?.focus());
  };
  const exportFile = (format: "json" | "csv" | "ics", scope = exportScope) => {
    if (!state) return;
    const rows = scope === "visible" ? visible : tasks;
    try {
      setActionError(false);
      if (!rows.length && format !== "json") throw new Error("There are no activities in this export scope. Change the filters or add an activity.");
      if (format === "json") downloadText(JSON.stringify({...state, boundary: SCHEDULE_BOUNDARY}, null, 2), "mosque-build-project-schedule.json", "application/json");
      if (format === "csv") downloadText("\uFEFF" + scheduleCsv(state, rows), "mosque-build-schedule.csv", "text/csv;charset=utf-8");
      if (format === "ics") {
        const calendar = scheduleCalendar(state, rows);
        if (!calendar.included) throw new Error("No dated activities can be exported. Add valid dates before downloading a calendar.");
        downloadText(calendar.text, "mosque-build-schedule.ics", "text/calendar;charset=utf-8");
        setMessage(`Calendar download requested: ${calendar.included} activities; ${calendar.omitted} without supported dates omitted. Reimporting may duplicate entries in your calendar app.`); return;
      }
      setMessage(`${format === "json" ? "Full working schedule" : `${rows.length} activities in CSV`} download requested. Check your downloads.`);
    } catch (error) {reportError(error);}
  };
  const update = (id: string, patch: Partial<ScheduleTask>) => {
    if (!state || conflict) return;
    try {
      const next = patchScheduleTask(state, id, patch);
      setUndo(null);
      const changed = next.tasks.find(task => task.id === id);
      save(next, active?.status === "complete" && changed?.status !== "complete" ? "Activity reopened for review because its completion record changed." : undefined);
    } catch (error) {reportError(error);}
  };
  const addTask = () => {
    if (!state || conflict) return;
    if (tasks.length >= 200) {setMessage("The schedule limit is 200 activities. Export your work before removing activities."); return;}
    const task: ScheduleTask = {id: crypto.randomUUID(), name: "", phase: query.phase !== "all" ? query.phase : "Construction", start: "", finish: "", progress: 0, status: "not-started", dependsOn: [], responsibleRole: query.role !== "all" ? query.role : "", evidenceRef: "", notes: ""};
    setUndo(null); save({...state, tasks: [...tasks, task]}); resetFilters(); select(task.id, true);
  };
  const duplicate = () => {
    if (!state || !active || conflict) return;
    try {const next = duplicateScheduleTask(state, active.id, crypto.randomUUID()); const copy = next.tasks[tasks.indexOf(active) + 1]; setUndo({state, selected}); save(next, "Activity copied with progress and completion evidence cleared. Review its dates and prerequisites."); resetFilters(); select(copy.id, true);} catch (error) {reportError(error);}
  };
  const remove = () => {
    if (!state || !active || conflict) return;
    try {const next = removeScheduleTask(state, active.id); setUndo({state, selected}); save(next, "Activity removed. Affected completed activities need review. Undo is available until the next edit or reload."); select(next.tasks[0]?.id ?? "", true);} catch (error) {reportError(error);}
  };
  const requestReload = () => {if (hasUnsaved.current) setConfirmReload(true); else reload();};
  if (!loaded) return <p role="status">Preparing integrated project schedule…</p>;
  if (!state) return <section id="project-schedule-title" className="schedulePlanner" aria-labelledby="schedule-title"><h2 id="schedule-title">Plan dependencies, dates and evidence together.</h2><p role="status">{message}</p>{loaded.kind === "missing" ? <>
    <p>Start with an empty schedule, or use an example sequence. Example durations are placeholders for your team to review; opening this page does not save them.</p>
    <div className="scheduleActions"><button onClick={() => save({...createBaselineSchedule(today), tasks: []})}>Create empty schedule</button><button onClick={() => {const next = createBaselineSchedule(today); save(next); select(next.tasks[0]?.id ?? "");}}>Use example schedule</button></div>
  </> : <><div className="scheduleActions">{typeof loaded.raw === "string" && <button onClick={() => {try {downloadText(loaded.raw!, "mosque-build-original-schedule.json", "application/json");} catch (error) {reportError(error);}}}>Download original schedule</button>}<button onClick={reload}>Retry loading saved schedule</button></div><a href="/my-project#project-data">Open project recovery</a></>}</section>;

  const activeBlockers = active ? taskBlockers(active, tasks) : [];
  const descendants = active ? downstreamTaskIds(tasks, active.id) : [];
  const exportRows = exportScope === "all" ? tasks : visible;
  const phases = [...new Set(tasks.map(task => task.phase))].sort();
  const roles = [...new Set(tasks.map(task => task.responsibleRole))].sort();
  const selectedHidden = !!active && !visible.some(task => task.id === active.id);
  return <section id="project-schedule-title" className="schedulePlanner" aria-labelledby="schedule-title">
    <header><div><div className="eyebrow dark">INTEGRATED PROJECT SCHEDULE</div><h2 id="schedule-title">Plan dependencies, dates and evidence together.</h2><p>Build a role-owned baseline from brief to opening. Progress is a project-team record—not certified work, payment entitlement or authority approval.</p></div><div className="scheduleHealth"><strong>{summary.progress}%</strong><span>duration-weighted input</span><small>{summary.overdue} overdue · {summary.blocked} blocked</small></div></header>
    <div className="scheduleMetrics"><span><b>{tasks.length} / 200</b> activities</span><span><b>{bounds.finish || "Dates needed"}</b> current finish</span><span><b>{summary.ready}</b> ready for review</span><span><b>{summary.complete}</b> complete with evidence</span></div>
    <div className="scheduleSaveState" role={unsaved || conflict || actionError ? "alert" : "status"}><b>{unsaved ? "Working changes are not saved." : conflict ? "Newer saved work needs review." : actionError ? "Action needs attention." : "Saved on this device."}</b><p>{message}</p>{unsaved || conflict ? <div className="scheduleActions">{unsaved && !conflict && <button onClick={() => save(state)}>Retry saving working copy</button>}<button onClick={() => exportFile("json")}>Download working copy</button><button onClick={requestReload}>Reload saved schedule</button></div> : null}</div>
    {confirmReload && <div className="scheduleNotice" role="alert"><b>Replace unsaved working changes with the saved schedule?</b><p>Download your working copy first. Reloading discards only this unsaved schedule.</p><div className="scheduleActions"><button onClick={() => exportFile("json")}>Download before reloading</button><button onClick={reload}>Discard working changes and reload</button><button onClick={() => setConfirmReload(false)}>Keep editing</button></div></div>}
    <div className="scheduleActions"><button onClick={addTask} disabled={tasks.length >= 200 || conflict} aria-describedby="schedule-edit-help">Add activity</button>{undo && <button disabled={conflict} onClick={() => {const restore = undo; if (save(restore.state, "Last structural change undone.")) {select(restore.selected); setUndo(null);}}}>Undo last change</button>}<button onClick={() => {try {document.body.setAttribute("data-schedule-print", "true"); window.print();} catch (error) {document.body.removeAttribute("data-schedule-print"); reportError(error);}}}>Print schedule</button><a href="/construction#baseline-title">Review saved baselines</a></div>
    <p id="schedule-edit-help" className="scheduleHelp">{conflict ? "Editing is paused because saved work changed. Download your work, then reload." : tasks.length >= 200 ? "The 200-activity limit is reached. Export before removing activities." : "New activities start without dates. Add dates when your team has a working estimate. Undo covers the last copy, removal or date shift."}</p>
    <div className="scheduleSearchRow">
      <label className="scheduleSearch">Find an activity<input type="search" value={query.text} maxLength={500} onChange={event => setFilter({text: event.target.value})} placeholder="Name, phase, role, note or evidence"/></label>
    </div><details className="scheduleFilterPanel"><summary>Filter and sort activities{Object.entries(query).filter(([key, value]) => key !== "text" && value !== EMPTY_SCHEDULE_QUERY[key as keyof ScheduleQuery]).length ? " · filters active" : ""}</summary><div className="scheduleFilters">
      <label>Schedule view<select value={query.status} onChange={event => setFilter({status: event.target.value})}><option value="all">All statuses</option>{scheduleStatuses.map(status => <option key={status} value={status}>{status.replaceAll("-", " ")}</option>)}</select></label>
      <label>Phase filter<select value={query.phase} onChange={event => setFilter({phase: event.target.value})}><option value="all">All phases</option>{phases.map(phase => <option key={phase} value={phase}>{phase || "No phase"}</option>)}</select></label>
      <label>Role filter<select value={query.role} onChange={event => setFilter({role: event.target.value})}><option value="all">All roles</option>{roles.map(role => <option key={role} value={role}>{role || "Unassigned"}</option>)}</select></label>
      <label>Review focus<select value={query.focus} onChange={event => setFilter({focus: event.target.value})}><option value="all">All activities</option><option value="review">Needs review</option><option value="overdue">Overdue</option><option value="week">Finishing within 7 days</option><option value="blocked">Blocked</option><option value="undated">Missing or reversed dates</option><option value="unassigned">Unassigned role</option></select></label>
      <label>Sort activities<select value={query.sort} onChange={event => setFilter({sort: event.target.value})}><option value="manual">Original order</option><option value="start">Start date</option><option value="finish">Finish date</option><option value="name">Activity name</option><option value="phase">Phase</option><option value="role">Responsible role</option><option value="progress">Lowest progress</option></select></label>
    </div></details>
    <div className="scheduleActions"><button onClick={resetFilters}>Clear filters</button><div className="scheduleViewToggle" role="group" aria-label="Activity layout"><button aria-pressed={view === "cards"} onClick={() => setView("cards")}>Activity cards</button><button aria-pressed={view === "timeline"} onClick={() => setView("timeline")}>Timeline</button></div><span role="status" aria-live="polite">Showing {visible.length} of {tasks.length} activities</span></div>
    <div className="scheduleLayout">
      <div className={`scheduleList ${view === "timeline" ? "scheduleTable" : "scheduleCards"}`} role="region" aria-label="Project schedule" tabIndex={0}>
        {view === "timeline" && <><p className="scheduleTimelineHelp">Scroll horizontally to see the full timeline. All bars share {bounds.start || "an unset start"} to {bounds.finish || "an unset finish"}; dates use calendar days.</p><div className="scheduleRow scheduleHead" aria-hidden="true"><span>Activity</span><span>Dates</span><span>Status</span><span>Progress</span><span>Timeline</span></div></>}
        {!visible.length && <div className="scheduleEmpty"><h3>{tasks.length ? "No activities match these filters." : "No activities yet."}</h3><p>{tasks.length ? "Clear filters to find the rest of your schedule." : "Add an activity to plan dates, responsibility and dependencies."}</p><button disabled={conflict && !tasks.length} onClick={tasks.length ? resetFilters : addTask}>{tasks.length ? "Show all activities" : "Add first activity"}</button></div>}
        {visible.map(task => {
          const blockers = taskBlockers(task, tasks), days = durationDays(task);
          const left = days ? Math.max(0, (Date.parse(task.start) - Date.parse(bounds.start)) / 86_400_000 / totalDays * 100) : 0;
          const width = days ? Math.min(100 - left, days / totalDays * 100) : 0;
          const reviewCount = issues.filter(issue => issue.taskId === task.id).length;
          return <button type="button" className={view === "cards" ? "scheduleActivityCard" : "scheduleRow"} data-selected={selected === task.id} key={task.id} aria-pressed={selected === task.id} onClick={() => select(task.id, true)}>
            <span><b>{label(task)}</b><small>{task.phase || "No phase"} · {task.responsibleRole || "No role assigned"}</small></span>
            <span><time>{task.start || "Start needed"}</time><small>to {task.finish || "finish needed"}{days ? ` · ${days} calendar day${days === 1 ? "" : "s"}` : ""}</small></span>
            <span><i data-status={blockers.length ? "blocked" : task.status}>{blockers.length ? "blocked by dependency" : task.status.replaceAll("-", " ")}</i>{reviewCount > 0 && <small>{reviewCount} review item{reviewCount === 1 ? "" : "s"}</small>}</span>
            <span>{task.progress}% reported</span><span className="ganttTrack" aria-label={`${task.name} spans ${durationDays(task)} days`}><i style={{marginLeft: `${left}%`, width: `${width}%`}}><b style={{width: `${task.progress}%`}}/></i></span>
          </button>;
        })}
      </div>
      <aside className="taskEditor" aria-label="Activity editor">
        {actionError && <p className="scheduleGap">{message}</p>}
        {selectedHidden && <div className="scheduleNotice"><p>The selected activity is hidden by your filters. Your edits still apply to it.</p><button onClick={resetFilters}>Show selected activity</button></div>}
        <fieldset className="taskEditFields" disabled={conflict}><legend className="scheduleSrOnly">Activity details</legend>{active ? <>
          <header><div><small>ACTIVITY DETAILS</small><h3 ref={editorHeading} tabIndex={-1}>{active.name || "New activity"}</h3></div><button onClick={() => setRemoving(true)}>Remove</button></header>
          {removing && <div className="scheduleNotice" role="alert"><b>Remove “{label(active)}”?</b><p>{descendants.length} downstream activities may be affected. Direct prerequisite links will be removed; affected completed activities will reopen for review.</p><div className="scheduleActions"><button onClick={remove}>Confirm removal</button><button onClick={() => setRemoving(false)}>Keep activity</button></div></div>}
          <button disabled={tasks.length >= 200} aria-describedby="schedule-copy-help" onClick={duplicate}>Duplicate activity</button><small id="schedule-copy-help">Copies dates, role, notes and prerequisites; clears progress and evidence. Limit: 200 activities.</small>
          <label>Activity name<input maxLength={500} value={active.name} onChange={event => update(active.id, {name: event.target.value})}/></label>
          <div className="editorPair"><label>Phase<input maxLength={200} list="schedule-phase-options" value={active.phase} onChange={event => update(active.id, {phase: event.target.value})}/></label><label>Responsible role<input maxLength={500} list="schedule-role-options" value={active.responsibleRole} onChange={event => update(active.id, {responsibleRole: event.target.value})} placeholder="Role, not a person"/></label></div>
          <datalist id="schedule-phase-options">{phases.filter(Boolean).map(phase => <option key={phase} value={phase}/>)}</datalist><datalist id="schedule-role-options">{roles.filter(Boolean).map(role => <option key={role} value={role}/>)}</datalist>
          <div className="editorPair"><label>Start<input type="date" value={active.start} max={active.finish || "9999-12-31"} onChange={event => update(active.id, {start: event.target.value})}/></label><label>Finish<input type="date" value={active.finish} min={active.start || "0001-01-01"} max="9999-12-31" onChange={event => update(active.id, {finish: event.target.value})}/></label></div>
          <p className="scheduleHelp">{durationDays(active) ? `${durationDays(active)} calendar days, including start and finish.` : "Both dates are needed for duration and calendar export."} Weekends and holidays are not excluded.</p>
          <label>Status<select value={active.status} onChange={event => update(active.id, {status: event.target.value as ScheduleTask["status"]})}>{scheduleStatuses.map(status => <option key={status} value={status}>{status.replaceAll("-", " ")}</option>)}</select></label>
          <label htmlFor="schedule-progress">Reported progress <output htmlFor="schedule-progress">{active.progress}%</output><input id="schedule-progress" aria-label="Reported progress" type="range" min="0" max="100" step="5" value={active.progress} aria-describedby="schedule-progress-help" onChange={event => update(active.id, {progress: Number(event.target.value)})}/></label><small id="schedule-progress-help">Progress is reported by your team. Completion also needs dates, an accountable role, evidence and completed prerequisites.</small>
          {activeBlockers.length > 0 && <div className="scheduleNotice"><b>Prerequisites to resolve</b><ul>{activeBlockers.map(id => <li key={id}>{tasks.some(task => task.id === id) ? <button onClick={() => select(id, true)}>{label(tasks.find(task => task.id === id)!)}</button> : `Missing activity: ${id}`}</li>)}</ul></div>}
          <label>Find a prerequisite<input type="search" value={dependencySearch} onChange={event => setDependencySearch(event.target.value)} placeholder="Activity name or phase"/></label>
          <fieldset className="scheduleDependencies"><legend>Dependencies</legend>{tasks.filter(task => task.id !== active.id && `${task.name} ${task.phase}`.toLocaleLowerCase().includes(dependencySearch.trim().toLocaleLowerCase())).map(task => <label className="dependencyCheck" key={task.id}><input type="checkbox" disabled={descendants.includes(task.id) && !active.dependsOn.includes(task.id)} checked={active.dependsOn.includes(task.id)} onChange={event => update(active.id, {dependsOn: event.target.checked ? [...active.dependsOn, task.id] : active.dependsOn.filter(id => id !== task.id)})}/><span>{label(task)}{descendants.includes(task.id) && <small>Already downstream; selecting would create a cycle.</small>}</span></label>)}{tasks.length < 2 && <p>Add another activity to define a prerequisite.</p>}{tasks.length > 1 && !tasks.some(task => task.id !== active.id && `${task.name} ${task.phase}`.toLocaleLowerCase().includes(dependencySearch.trim().toLocaleLowerCase())) && <p>No prerequisites match this search. Clear the search to see all activities.</p>}{active.dependsOn.filter(id => !tasks.some(task => task.id === id)).map(id => <button key={id} onClick={() => update(active.id, {dependsOn: active.dependsOn.filter(dep => dep !== id)})}>Remove missing prerequisite: {id}</button>)}</fieldset>
          <details><summary>{descendants.length} downstream activities</summary>{descendants.length ? <ul>{descendants.map(id => <li key={id}><button onClick={() => select(id, true)}>{label(tasks.find(task => task.id === id)!)}</button></li>)}</ul> : <p>No other activity depends on this one.</p>}</details>
          <label>Evidence reference<input maxLength={2000} value={active.evidenceRef} onChange={event => update(active.id, {evidenceRef: event.target.value})} placeholder="Record, inspection or document reference"/></label>
          <label>Planning notes<textarea maxLength={10000} rows={3} value={active.notes} onChange={event => update(active.id, {notes: event.target.value})}/></label><small>{active.notes.length.toLocaleString()} / 10,000 characters</small>
          {scheduleGaps(active, tasks).length ? <p className="scheduleGap"><b>Review gaps:</b> {scheduleGaps(active, tasks).join(", ")}.</p> : <p className="scheduleReady">Minimum planning fields recorded.</p>}
          {issues.filter(issue => issue.taskId === active.id).map(issue => <p className="scheduleGap" key={issue.code}>{issue.message}</p>)}
        </> : <p>Select an activity to edit it.</p>}</fieldset>
      </aside>
    </div>
    <details className="schedulePanel"><summary>Review dates and responsibility · {issues.length} items</summary><p>Review date: <time>{today}</time> (this device’s local date). Findings are planning prompts, not authority decisions.</p>{issues.length ? <ul className="scheduleIssueList">{issues.map((issue, index) => <li key={`${issue.taskId}-${issue.code}`}><button onClick={() => select(issue.taskId, true)}>{index + 1}. {label(tasks.find(task => task.id === issue.taskId)!)}</button><p>{issue.message}</p></li>)}</ul> : <p>No issues found by these limited planning checks. Professional review is still required.</p>}
      <h3>Role workload</h3><p>Overlapping dates flag a coordination question. A role may represent a team; this does not establish a staffing shortage. Planned days can overlap.</p>{workload.length ? <ul className="scheduleWorkload">{workload.map(item => <li key={item.role}><b>{item.role}</b><span>{item.open} open / {item.count} activities · {item.plannedDays} planned calendar days · {item.overlaps} overlapping pairs</span></li>)}</ul> : <p>Assign roles to see the workload overview.</p>}
    </details>
    <details className="schedulePanel"><summary>Preview a date shift</summary><p>Move unfinished activities by calendar days. Completed records stay unchanged. Review the before-and-after dates before applying.</p><fieldset disabled={conflict || unsaved} className="scheduleShiftFields"><legend className="scheduleSrOnly">Date shift options</legend><div className="scheduleFilters"><label>Activities to shift<select value={shiftScope} onChange={event => {setShiftScope(event.target.value); setPreview(null);}}><option value="selected">Selected activity</option><option value="visible">All filtered activities ({visible.length})</option></select></label><label>Shift by calendar days<input type="number" min={-3650} max={3650} step={1} value={shiftDays} onChange={event => {setShiftDays(event.target.value); setPreview(null);}} aria-describedby="schedule-shift-help"/></label></div><p id="schedule-shift-help">Use a positive number for later dates or a negative number for earlier dates, up to 3,650 days.</p><label className="dependencyCheck"><input type="checkbox" checked={includeDependents} onChange={event => {setIncludeDependents(event.target.checked); setPreview(null);}}/>Include downstream activities, even if hidden by filters</label><button disabled={shiftScope === "selected" ? !active : !visible.length} onClick={() => {try {setActionError(false); setPreview(previewScheduleShift(state, shiftScope === "selected" ? [selected] : visible.map(task => task.id), Number(shiftDays), includeDependents, today)); setMessage("Date shift preview ready. Nothing has been changed.");} catch (error) {setPreview(null); reportError(error);}}}>Preview date shift</button></fieldset>
      {actionError && <p className="scheduleGap">{message}</p>}
      {(unsaved || conflict) && <p role="status">Save or recover your working changes before previewing a date shift.</p>}
      {preview && <div className="scheduleShiftPreview"><h3>{preview.changes.length} activities will move</h3><p>{preview.skippedComplete} completed {preview.skippedComplete === 1 ? "activity" : "activities"} kept unchanged. Baseline snapshots will not change.</p><ul>{preview.changes.map(change => <li key={change.id}><b>{change.name || "Untitled activity"}</b><span>{change.start} → {change.nextStart} (start)</span><span>{change.finish} → {change.nextFinish} (finish)</span></li>)}</ul>{preview.issues.length > 0 && <p className="scheduleGap">The proposed schedule has {preview.issues.length} review items among affected activities. Review dates, roles and prerequisite overlap after applying.</p>}<div className="scheduleActions"><button disabled={conflict || unsaved} onClick={() => {try {const next = applyScheduleShift(state, preview); setUndo({state, selected}); save(next, "Date shift applied. Review the schedule before relying on it. Undo is available until the next edit or reload.");} catch (error) {reportError(error); setPreview(null);}}}>Apply reviewed date shift</button><button onClick={() => setPreview(null)}>Cancel date shift</button></div></div>}
    </details>
    <details className="schedulePanel"><summary>Download and share the schedule</summary><p>Exports include your notes and evidence references. Review them before sharing. Downloads are copies, not a connection to a shared project.</p><label>CSV and calendar scope<select value={exportScope} onChange={event => setExportScope(event.target.value)}><option value="all">All activities ({tasks.length})</option><option value="visible">Filtered activities ({visible.length})</option></select></label><p>{exportRows.filter(task => durationDays(task) > 0 && task.finish < "9999-12-31").length} of {exportRows.length} activities have dates suitable for a calendar. Undated or unsupported dates are omitted.</p><div className="scheduleActions"><button onClick={() => exportFile("json")}>Export schedule</button><button disabled={!exportRows.length} onClick={() => exportFile("csv")}>Download spreadsheet CSV</button><button disabled={!exportRows.some(task => durationDays(task) > 0 && task.finish < "9999-12-31")} onClick={() => exportFile("ics")}>Download calendar</button></div><p className="scheduleHelp">JSON always contains the full working schedule. CSV and calendar follow the selected scope. Calendar entries are all-day planning dates without reminders; importing again may create duplicates. Use My project → Project data to restore a project package.</p><a href="/my-project#project-data">Project backups and recovery</a></details>
    <footer><b>Control boundary</b><p>{SCHEDULE_BOUNDARY}</p></footer>
  </section>;
}
