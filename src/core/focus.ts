import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { InputError } from "./ledger";
import { localDay } from "./session";
import { plus } from "./planning";
import { weekStart } from "./appearance";
import { scheduled, Appearance } from "./habits";

export const modes = [
  "Pomodoro",
  "Countdown",
  "Stopwatch",
  "Short break",
  "Long break",
] as const;
export type Mode = (typeof modes)[number];
export type Settings = {
  pomodoro: number;
  short: number;
  long: number;
  countdown: number;
  appearance: Appearance;
  alerts: number;
};
export type FocusInput = {
  mode: Mode;
  category: "Work" | "Study";
  task: string | null;
  project: string | null;
  alerts: number;
};
export type Session = FocusInput & {
  id: string;
  started: number;
  ended: number | null;
  running: number | null;
  elapsed: number;
  duration: number;
  round: number;
  taskName: string | null;
  projectName: string | null;
};
export function preferences(sql: DB) {
  return sql.getFirstSync<Settings>("SELECT * FROM productivity_settings")!;
}
export const lengthKey = {
  Pomodoro: "pomodoro",
  Countdown: "countdown",
  "Short break": "short",
  "Long break": "long",
} as const;
export const isBreak = (mode: Mode) =>
  mode === "Short break" || mode === "Long break";
export function duration(mode: Mode, s: Settings) {
  if (mode === "Stopwatch") return 0;
  const minutes = s[lengthKey[mode]];
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720)
    throw new InputError("Choose a whole duration from 1 to 720 minutes.");
  return minutes * 60000;
}
const query =
  "SELECT f.*,e.body taskName,p.name projectName FROM focus_sessions f LEFT JOIN entries e ON f.task=e.id LEFT JOIN projects p ON f.project=p.id";
export function active(sql: DB) {
  return sql.getFirstSync<Session>(query + " WHERE f.ended IS NULL");
}
export function finishedSession(sql: DB, id: string) {
  return sql.getFirstSync<Session>(
    query + " WHERE f.id=? AND f.ended IS NOT NULL",
    id,
  );
}
export function history(sql: DB, limit = 20) {
  return sql.getAllSync<Session>(
    query +
      " WHERE f.ended IS NOT NULL ORDER BY f.ended DESC,f.rowid DESC LIMIT ?",
    limit,
  );
}
export function deadline(s: Session) {
  return s.running !== null && s.duration
    ? s.running + s.duration - s.elapsed
    : null;
}
export function elapsed(s: Session, now: number) {
  const raw =
    s.elapsed + (s.running === null ? 0 : Math.max(0, now - s.running));
  return s.duration ? Math.min(raw, s.duration) : raw;
}
export function display(ms: number) {
  const seconds = Math.floor(ms / 1000),
    hours = Math.floor(seconds / 3600);
  return [
    ...(hours ? [hours] : []),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function nextMode(last?: Session): Mode {
  return last?.mode === "Pomodoro" && last.duration === last.elapsed
    ? last.round === 4
      ? "Long break"
      : "Short break"
    : "Pomodoro";
}
export function startFocus(
  sql: DB,
  d: FocusInput,
  s: Settings,
  now = Date.now(),
) {
  if (!modes.includes(d.mode) || !["Work", "Study"].includes(d.category))
    throw new InputError("Choose a timer and activity.");
  const length = duration(d.mode, s),
    id = randomUUID();
  sql.withTransactionSync(() => {
    if (active(sql)) throw new InputError("Stop the current session first.");
    const last = sql.getFirstSync<Session>(
      query +
        " WHERE f.mode='Pomodoro' AND f.elapsed=f.duration ORDER BY f.ended DESC,f.rowid DESC LIMIT 1",
    );
    const round =
      d.mode === "Pomodoro"
        ? last && localDay(new Date(last.started)) === localDay(new Date(now))
          ? (last.round % 4) + 1
          : 1
        : 0;
    const taskId = isBreak(d.mode) ? null : d.task;
    let project = isBreak(d.mode) ? null : d.project;
    if (taskId) {
      const selected = sql.getFirstSync<{ project: string | null }>(
        "SELECT d.project FROM task_details d JOIN entries e ON d.id=e.id WHERE d.id=? AND e.done=0 AND d.status<>'Cancelled'",
        taskId,
      );
      if (!selected) throw new InputError("Choose an open task.");
      project = selected.project ?? project;
      sql.runSync("UPDATE task_details SET pristine=0 WHERE id=?", taskId);
    }
    const updated = { ...preferences(sql), alerts: +!!d.alerts };
    if (d.mode !== "Stopwatch") updated[lengthKey[d.mode]] = length / 60000;
    sql.runSync(
      "UPDATE productivity_settings SET pomodoro=?,countdown=?,short=?,long=?,alerts=?",
      updated.pomodoro,
      updated.countdown,
      updated.short,
      updated.long,
      updated.alerts,
    );
    sql.runSync(
      "INSERT INTO focus_sessions VALUES(?,?,?,?,?,?,0,?,?,NULL,?,?)",
      id,
      d.mode,
      d.category,
      taskId,
      project,
      length,
      now,
      now,
      updated.alerts,
      round,
    );
  });
  return id;
}
export function control(
  sql: DB,
  id: string,
  action: "Pause" | "Resume" | "Stop" | "Expire",
  now = Date.now(),
) {
  let changed = false;
  sql.withTransactionSync(() => {
    const s = active(sql);
    if (!s || s.id !== id) return;
    const end = deadline(s),
      expired = end !== null && end <= now;
    if (action === "Expire" && !expired) return;
    if (!expired && action === "Resume") {
      if (s.running !== null) return;
      sql.runSync("UPDATE focus_sessions SET running=? WHERE id=?", now, id);
      changed = true;
      return;
    }
    if (action === "Pause" && s.running === null) return;
    const until = expired ? end : now;
    if (s.running !== null && until > s.running)
      sql.runSync(
        "INSERT INTO focus_segments VALUES(?,?,?,?)",
        randomUUID(),
        id,
        s.running,
        until,
      );
    const finish = expired || action === "Stop";
    sql.runSync(
      "UPDATE focus_sessions SET elapsed=?,running=NULL,ended=? WHERE id=?",
      elapsed(s, until),
      finish ? until : null,
      id,
    );
    changed = true;
  });
  return changed;
}
export function recover(sql: DB, now = Date.now()) {
  const s = active(sql);
  if (!s) return false;
  const end = deadline(s);
  return end !== null && end <= now && control(sql, s.id, "Expire", now);
}
export function focusedTime(
  sql: DB,
  field: "task" | "project",
  id: string,
  now = Date.now(),
) {
  const total = sql.getFirstSync<{ ms: number }>(
    `SELECT coalesce(sum(elapsed),0) ms FROM focus_sessions WHERE ${field}=? AND ended IS NOT NULL AND mode NOT IN ('Short break','Long break')`,
    id,
  )!.ms;
  const s = active(sql);
  return (
    total + (s && s[field] === id && !isBreak(s.mode) ? elapsed(s, now) : 0)
  );
}
export function links(sql: DB) {
  return {
    tasks: sql.getAllSync<{ id: string; name: string; project: string | null }>(
      "SELECT e.id,e.body name,t.project FROM entries e JOIN task_details t ON e.id=t.id WHERE e.done=0 AND t.status<>'Cancelled' ORDER BY e.updated DESC",
    ),
    projects: sql.getAllSync<{ id: string; name: string }>(
      "SELECT id,name FROM projects ORDER BY name",
    ),
  };
}
export function estimateBalance(minutes: number, ms: number, done: boolean) {
  if (!minutes) return "";
  const delta = minutes * 60000 - ms;
  if (!delta) return "On estimate";
  return (
    display(Math.abs(delta)) +
    (delta < 0
      ? " over estimate"
      : done
        ? " under estimate"
        : " remaining in estimate")
  );
}
export function insights(
  sql: DB,
  today: string,
  now = Date.now(),
  first: "Monday" | "Sunday" = "Monday",
) {
  const from = weekStart(today, first),
    to = plus(from, 6),
    previousStart = plus(from, -7);
  const midnight = (day: string) => new Date(day + "T00:00").getTime();
  const segments = sql.getAllSync<{
    start: number;
    finish: number;
    category: string;
  }>(
    "SELECT g.start,g.finish,f.category FROM focus_segments g JOIN focus_sessions f ON f.id=g.session WHERE f.mode NOT IN ('Short break','Long break') AND g.finish>? AND g.start<?",
    midnight(previousStart),
    midnight(plus(to, 1)),
  );
  const current = active(sql);
  if (current && current.running !== null && !isBreak(current.mode))
    segments.push({
      category: current.category,
      start: current.running,
      finish: Math.min(now, deadline(current) ?? now),
    });
  const logs = scheduled(sql, previousStart, to);
  const completions = sql.getAllSync<{ completed: number }>(
    "SELECT completed FROM task_details WHERE completed>=? AND completed<?",
    midnight(previousStart),
    midnight(plus(to, 1)),
  );
  const fortnight = Array.from({ length: 14 }, (_, i) => {
    const day = plus(previousStart, i),
      start = midnight(day),
      end = midnight(plus(day, 1));
    const time = (category: string) =>
      segments.reduce(
        (sum, r) =>
          sum +
          (r.category === category
            ? Math.max(0, Math.min(end, r.finish) - Math.max(start, r.start))
            : 0),
        0,
      );
    const study = time("Study"),
      work = time("Work"),
      due = logs.filter((l) => l.day === day);
    return {
      day,
      study,
      work,
      ms: study + work,
      tasks: completions.filter(
        (t) => t.completed >= start && t.completed < end,
      ).length,
      done: due.filter((l) => l.done).length,
      scheduled: due.length,
    };
  });
  const rows = fortnight.slice(7);
  const through = rows.filter((r) => r.day <= today);
  const sum = (key: "study" | "work" | "ms" | "tasks" | "done" | "scheduled") =>
    through.reduce((s, r) => s + r[key], 0);
  const previous = fortnight.slice(0, through.length);
  const prior = (key: "ms" | "tasks" | "done" | "scheduled") =>
    previous.reduce((s, r) => s + r[key], 0);
  const change = {
    minutes: Math.round(sum("ms") / 60000) - Math.round(prior("ms") / 60000),
    tasks: sum("tasks") - prior("tasks"),
    habitPoints:
      sum("scheduled") && prior("scheduled")
        ? Math.round(
            (100 * sum("done")) / sum("scheduled") -
              (100 * prior("done")) / prior("scheduled"),
          )
        : null,
  };
  const peak = through.reduce((a, b) => (b.ms > a.ms ? b : a));
  const tasks = sql.getFirstSync<{
    total: number;
    done: number;
    overdue: number;
  }>(
    "SELECT count(*) total,count(CASE WHEN e.done=1 THEN 1 END) done,count(CASE WHEN d.due<>'' AND d.due<? AND e.done=0 THEN 1 END) overdue FROM entries e JOIN task_details d ON d.id=e.id WHERE d.status<>'Cancelled'",
    today,
  )!;
  return {
    rows,
    change,
    today: through[through.length - 1]!,
    peak,
    work: sum("work"),
    study: sum("study"),
    ms: sum("ms"),
    completed: sum("tasks"),
    done: sum("done"),
    scheduled: sum("scheduled"),
    tasks,
  };
}
