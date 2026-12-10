import {dependencyCycle, durationDays, safeSchedule, scheduleGaps, taskBlockers, validScheduleDate, type ScheduleState, type ScheduleTask} from "./project-schedule";

export const SCHEDULE_BOUNDARY = "Project-team planning record; dates are calendar days, not a contract programme or certification. Verify sequencing, resources, safety, inspections and completion with qualified parties.";
const DAY = 86_400_000;
export function localScheduleDay(now = new Date()) {
  return `${now.getFullYear().toString().padStart(4, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function shiftScheduleDate(value: string, days: number) {
  if (!validScheduleDate(value) || !Number.isInteger(days) || Math.abs(days) > 3650) throw new Error("Use a valid date and a whole-day shift between −3650 and 3650.");
  const date = new Date(Date.parse(`${value}T00:00:00Z`) + days * DAY);
  const result = date.toISOString().slice(0, 10);
  if (!validScheduleDate(result) || result < "0001-01-01") throw new Error("The shifted date is outside the supported calendar.");
  return result;
}
export type ScheduleIssueCode = "dates" | "name" | "role" | "phase" | "dependency" | "sequence" | "completion" | "overdue" | "progress";
export type ScheduleIssue = {taskId: string; code: ScheduleIssueCode; message: string; relatedIds: string[]};
export function scheduleIssues(tasks: ScheduleTask[], today: string): ScheduleIssue[] {
  const byId = new Map(tasks.map(task => [task.id, task]));
  const cycle = dependencyCycle(tasks);
  return tasks.flatMap(task => {
    const issues: ScheduleIssue[] = [];
    const add = (code: ScheduleIssueCode, message: string, relatedIds: string[] = []) => issues.push({taskId: task.id, code, message, relatedIds});
    if (!task.name.trim()) add("name", "Give this activity a name.");
    if (!durationDays(task)) add("dates", "Add a start and finish, with finish on or after start.");
    if (!task.responsibleRole.trim()) add("role", "Assign an accountable role.");
    if (!task.phase.trim()) add("phase", "Assign a project phase.");
    const missing = task.dependsOn.filter(id => !byId.has(id) || id === task.id);
    if (missing.length || cycle) add("dependency", cycle ? "The schedule contains a dependency cycle; review the dependency chain." : "Replace missing or self-referencing prerequisites.", missing);
    const overlap = task.dependsOn.filter(id => { const before = byId.get(id); return before && durationDays(before) > 0 && durationDays(task) > 0 && before.finish >= task.start; });
    if (overlap.length) add("sequence", "This activity starts before a prerequisite finishes. Confirm the intended sequence; dates have not been moved.", overlap);
    if (task.status === "complete" && (scheduleGaps(task, tasks).length || taskBlockers(task, tasks).length)) add("completion", "Completion needs review: check progress, dates, role, evidence and prerequisites.");
    if (task.status !== "complete" && validScheduleDate(today) && durationDays(task) > 0 && task.finish < today) add("overdue", "The planned finish has passed; review remaining work and dates.");
    if ((task.status === "not-started" && task.progress > 0) || (task.progress === 100 && task.status !== "complete")) add("progress", "Reported progress and status need review; 100% input is not verified completion.");
    return issues;
  });
}
export type ScheduleQuery = {text: string; status: string; phase: string; role: string; focus: string; sort: string};
export const EMPTY_SCHEDULE_QUERY: ScheduleQuery = {text: "", status: "all", phase: "all", role: "all", focus: "all", sort: "manual"};
export function selectScheduleTasks(tasks: ScheduleTask[], query: ScheduleQuery, today: string) {
  const needle = query.text.trim().toLocaleLowerCase();
  const issues = new Set(scheduleIssues(tasks, today).map(issue => issue.taskId));
  const upcoming = validScheduleDate(today) && today <= "9999-12-24" ? shiftScheduleDate(today, 7) : today;
  const rows = tasks.filter(task => {
    if (needle && ![task.name, task.phase, task.responsibleRole, task.notes, task.evidenceRef, task.id].some(text => text.toLocaleLowerCase().includes(needle))) return false;
    if (query.status !== "all" && task.status !== query.status) return false;
    if (query.phase !== "all" && task.phase !== query.phase) return false;
    if (query.role !== "all" && task.responsibleRole !== query.role) return false;
    if (query.focus === "review") return issues.has(task.id);
    if (query.focus === "blocked") return task.status === "blocked" || taskBlockers(task, tasks).length > 0;
    if (query.focus === "undated") return durationDays(task) === 0;
    if (query.focus === "unassigned") return !task.responsibleRole.trim();
    if (query.focus === "overdue") return task.status !== "complete" && durationDays(task) > 0 && validScheduleDate(today) && task.finish < today;
    if (query.focus === "week") return task.status !== "complete" && durationDays(task) > 0 && validScheduleDate(today) && task.finish >= today && task.finish <= upcoming;
    return true;
  });
  if (query.sort === "manual") return rows;
  return rows.sort((a, b) => {
    if (query.sort === "start" || query.sort === "finish") {
      const key = query.sort;
      const av = durationDays(a) ? a[key] : "99999", bv = durationDays(b) ? b[key] : "99999";
      return av.localeCompare(bv);
    }
    if (query.sort === "progress") return a.progress - b.progress;
    const key = query.sort === "role" ? "responsibleRole" : query.sort === "phase" ? "phase" : "name";
    return a[key].localeCompare(b[key]);
  });
}
export function downstreamTaskIds(tasks: ScheduleTask[], id: string) {
  const found = new Set<string>(), pending = [id];
  while (pending.length) {
    const current = pending.pop()!;
    for (const task of tasks) if (task.id !== id && task.dependsOn.includes(current) && !found.has(task.id)) {found.add(task.id); pending.push(task.id);}
  }
  return tasks.filter(task => found.has(task.id)).map(task => task.id);
}
export function roleWorkload(tasks: ScheduleTask[]) {
  const roles = [...new Set(tasks.map(task => task.responsibleRole.trim()).filter(Boolean))];
  return roles.map(role => {
    const assigned = tasks.filter(task => task.responsibleRole.trim() === role);
    const open = assigned.filter(task => task.status !== "complete");
    let overlaps = 0;
    for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) if (durationDays(open[i]) && durationDays(open[j]) && open[i].start <= open[j].finish && open[j].start <= open[i].finish) overlaps++;
    return {role, count: assigned.length, open: open.length, plannedDays: open.reduce((sum, task) => sum + durationDays(task), 0), overlaps};
  }).sort((a, b) => b.overlaps - a.overlaps || a.role.localeCompare(b.role));
}
function requireState(state: ScheduleState) {if (!safeSchedule(state)) throw new Error("The working schedule is invalid. Export it before making changes.");}
export function duplicateScheduleTask(state: ScheduleState, id: string, newId: string) {
  requireState(state);
  const task = state.tasks.find(item => item.id === id);
  if (!task || !newId.trim() || newId.length > 200 || state.tasks.some(item => item.id === newId)) throw new Error("Choose an existing activity and a unique copy identifier.");
  if (state.tasks.length >= 200) throw new Error("The schedule limit is 200 activities.");
  const copy: ScheduleTask = {...task, id: newId, name: `${task.name || "Untitled activity"} (copy)`.slice(0, 500), progress: 0, status: "not-started", evidenceRef: "", dependsOn: [...task.dependsOn]};
  const tasks = [...state.tasks]; tasks.splice(tasks.indexOf(task) + 1, 0, copy);
  return {...state, tasks};
}
export function removeScheduleTask(state: ScheduleState, id: string) {
  requireState(state);
  if (!state.tasks.some(task => task.id === id)) throw new Error("Select an existing activity to remove.");
  const affected = new Set(downstreamTaskIds(state.tasks, id));
  return {...state, tasks: state.tasks.filter(task => task.id !== id).map(task => ({...task, dependsOn: task.dependsOn.filter(dep => dep !== id), status: affected.has(task.id) && task.status === "complete" ? "ready-for-review" as const : task.status}))};
}
export type ScheduleShift = {source: string; next: ScheduleState; changes: {id: string; name: string; start: string; finish: string; nextStart: string; nextFinish: string}[]; skippedComplete: number; issues: ScheduleIssue[]};
export function previewScheduleShift(state: ScheduleState, ids: string[], days: number, includeDependents: boolean, today: string): ScheduleShift {
  requireState(state);
  if (!Number.isInteger(days) || days === 0 || Math.abs(days) > 3650) throw new Error("Enter a nonzero whole-day shift between −3650 and 3650.");
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !state.tasks.some(task => task.id === id))) throw new Error("Select existing activities to shift.");
  if (dependencyCycle(state.tasks) || state.tasks.some(task => task.dependsOn.some(dep => !state.tasks.some(item => item.id === dep)))) throw new Error("Repair missing or circular dependencies before shifting dates.");
  const selected = new Set(ids);
  if (includeDependents) for (const id of ids) for (const next of downstreamTaskIds(state.tasks, id)) selected.add(next);
  const changes: ScheduleShift["changes"] = [];
  let skippedComplete = 0;
  const tasks = state.tasks.map(task => {
    if (!selected.has(task.id)) return task;
    if (task.status === "complete") {skippedComplete++; return task;}
    if (!durationDays(task)) throw new Error(`Set valid start and finish dates for “${task.name || "Untitled activity"}” before shifting.`);
    const start = shiftScheduleDate(task.start, days), finish = shiftScheduleDate(task.finish, days);
    changes.push({id: task.id, name: task.name, start: task.start, finish: task.finish, nextStart: start, nextFinish: finish});
    return {...task, start, finish, status: task.status === "ready-for-review" ? (task.progress > 0 ? "in-progress" as const : "not-started" as const) : task.status};
  });
  if (!changes.length) throw new Error("No unfinished activities can be shifted. Completed records are kept unchanged.");
  const next = {...state, tasks};
  return {source: JSON.stringify(state), next, changes, skippedComplete, issues: scheduleIssues(tasks, today).filter(issue => selected.has(issue.taskId))};
}
export function applyScheduleShift(state: ScheduleState, preview: ScheduleShift) {
  if (JSON.stringify(state) !== preview.source) throw new Error("The schedule changed after this preview. Preview the shift again.");
  requireState(preview.next);
  return preview.next;
}
const csvCell = (value: string | number) => {
  const text = String(value), safe = /^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};
export function scheduleCsv(state: ScheduleState, tasks = state.tasks) {
  requireState(state);
  const headings = ["Activity ID", "Activity", "Phase", "Start", "Finish", "Calendar days", "Status", "Reported progress %", "Responsible role", "Prerequisite IDs", "Prerequisites", "Evidence reference", "Notes", "Planning boundary"];
  const rows = tasks.map(task => [task.id, task.name, task.phase, task.start, task.finish, durationDays(task), task.status, task.progress, task.responsibleRole, task.dependsOn.join("; "), task.dependsOn.map(id => state.tasks.find(item => item.id === id)?.name || id).join("; "), task.evidenceRef, task.notes, SCHEDULE_BOUNDARY]);
  return [headings, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
}
const icsText = (text: string) => text.replaceAll("\\", "\\\\").replace(/\r\n|\r|\n/g, "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
export function foldCalendarLine(line: string) {
  const encoder = new TextEncoder(); let current = "", result = "", bytes = 0;
  for (const character of line) {const size = encoder.encode(character).length; if (bytes + size > 75) {result += `${current}\r\n`; current = " "; bytes = 1;} current += character; bytes += size;}
  return result + current;
}
export function scheduleCalendar(state: ScheduleState, tasks = state.tasks, now = new Date()) {
  requireState(state);
  if (!Number.isFinite(now.getTime())) throw new Error("A valid export time is required.");
  let omitted = 0;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//mosque.build//Planning schedule//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Mosque project planning"];
  for (const task of tasks) {
    if (!durationDays(task) || task.finish >= "9999-12-31" || task.start < "0001-01-01") {omitted++; continue;}
    lines.push("BEGIN:VEVENT", `UID:${encodeURIComponent(task.id)}@schedule.mosque.build`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${task.start.replaceAll("-", "")}`, `DTEND;VALUE=DATE:${shiftScheduleDate(task.finish, 1).replaceAll("-", "")}`, `SUMMARY:${icsText(task.name || "Untitled activity")}`, `DESCRIPTION:${icsText(`${SCHEDULE_BOUNDARY}\nPhase: ${task.phase}\nResponsible role: ${task.responsibleRole || "Unassigned"}\nStatus: ${task.status}; reported progress: ${task.progress}%\nEvidence: ${task.evidenceRef || "Not recorded"}\n${task.notes}`)}`, "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return {text: lines.map(foldCalendarLine).join("\r\n") + "\r\n", included: tasks.length - omitted, omitted};
}
