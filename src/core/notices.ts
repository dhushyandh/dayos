import { withReminderQueue } from "./reminderQueue";
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from "expo-notifications";
import { enabled, local } from "./local";
import { scheduled, habits, timeline } from "./habits";
import { active, deadline } from "./focus";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import * as N from "expo-notifications";
import { clock, events, occurrences, eventFire, times } from "./calendar";
import { plus } from "./planning";
import { localDay } from "./session";
import { InputError } from "./ledger";
export type Prefs = {
  quiet_start: string;
  quiet_end: string;
  morning: string;
  evening: string;
  overdue: string;
  lead: string;
};
export function prefs(sql: DB) {
  return sql.getFirstSync<Prefs>("SELECT * FROM reminder_settings")!;
}
export function configure(sql: DB, p: Prefs) {
  const { quiet_start: a, quiet_end: b, morning, evening, overdue, lead } = p;
  if (
    [a, b, morning, evening, overdue].some((t) => t && !clock(t)) ||
    !!a !== !!b ||
    (a && a === b) ||
    !["Off", ...times].includes(lead)
  )
    throw new InputError(
      "Use HH:mm or leave blank. Quiet hours need two different times.",
    );
  sql.runSync(
    "UPDATE reminder_settings SET quiet_start=?,quiet_end=?,morning=?,evening=?,overdue=?,lead=?",
    a,
    b,
    morning,
    evening,
    overdue,
    lead,
  );
}
export function quiet(fire: number, p: Prefs) {
  const date = new Date(fire),
    t = date.toTimeString().slice(0, 5),
    { quiet_start: a, quiet_end: b } = p;
  if (a && (a < b ? t >= a && t < b : t >= a || t < b)) {
    if (t >= a && a > b) date.setDate(date.getDate() + 1);
    date.setHours(+b.slice(0, 2), +b.slice(3), 0, 0);
  }
  return date.getTime();
}
const bodies = {
  Habit: "Time for a habit.",
  Focus: "Your timer has finished.",
  Task: "A task needs your attention.",
  Payment: "Review a scheduled payment.",
  Goal: "Review your savings goal.",
  Event: "Check your calendar.",
  Morning: "Plan your day.",
  Evening: "Review your day.",
  Overdue: "Review overdue tasks.",
  Budget: "Review your budget.",
};
type Scope = "task" | "finance" | "calendar" | "budget" | "routine";
export type Job = {
  id: string;
  scope: Scope;
  kind: keyof typeof bodies;
  record: string;
  day: string;
  fire: number;
  nominal?: number;
  revision: string;
  snoozed: number;
  state?: string;
};
export function lookup(sql: DB, id: string) {
  return sql.getFirstSync<Job>(
    "SELECT * FROM notification_jobs WHERE id=?",
    id,
  );
}
export function history(sql: DB, id: string, action: string) {
  sql.runSync(
    "INSERT INTO notification_history(job,action,created) SELECT id,?,? FROM notification_jobs WHERE id=?",
    action,
    Date.now(),
    id,
  );
}
export function current(
  sql: DB,
  j: Pick<Job, "kind" | "record" | "day" | "revision">,
) {
  switch (j.kind) {
    case "Habit": {
      const h = habits(sql).find((h) => h.id === j.record);
      if (!h || h.status !== "Active" || h.reminder !== j.revision)
        return false;
      const state = timeline(sql, h.id).at(j.day);
      return !!state.target && !state.done;
    }
    case "Focus": {
      const s = active(sql);
      return (
        (s?.id === j.record && deadline(s) === Number(j.revision)) ||
        !!sql.getFirstSync(
          "SELECT 1 FROM focus_sessions WHERE id=? AND ended=? AND duration>0 AND duration=elapsed",
          j.record,
          Number(j.revision),
        )
      );
    }
    case "Task":
      return !!sql.getFirstSync(
        "SELECT 1 FROM task_details d JOIN entries e ON d.id=e.id WHERE d.id=? AND e.done=0 AND d.status<>'Cancelled' AND d.due=? AND d.remind=?",
        j.record,
        j.day,
        j.revision,
      );
    case "Payment":
      return !!sql.getFirstSync(
        "SELECT 1 FROM obligations WHERE id=? AND state='Active' AND due<=? AND reminder=1",
        j.record,
        j.day,
      );
    case "Event":
      return !!sql.getFirstSync(
        "SELECT 1 FROM events WHERE id=? AND updated=?",
        j.record,
        j.revision,
      );
    case "Goal":
      return !!sql.getFirstSync(
        "SELECT 1 FROM goals WHERE id=? AND reminder=1 AND target>coalesce((SELECT sum(amount) FROM contributions WHERE goal=goals.id),0)",
        j.record,
      );
    case "Overdue":
      return (
        prefs(sql).overdue === j.revision &&
        !!sql.getFirstSync(
          "SELECT 1 FROM task_details d JOIN entries e ON d.id=e.id WHERE e.done=0 AND d.status<>'Cancelled' AND d.due<>'' AND d.due<?",
          j.day,
        )
      );
    case "Morning":
    case "Evening":
      return (
        prefs(sql)[j.kind === "Morning" ? "morning" : "evening"] === j.revision
      );
    default:
      return true;
  }
}
export function calendarJobs(sql: DB, now: number) {
  const p = prefs(sql),
    today = localDay(new Date(now)),
    jobs: Job[] = [];
  function add(
    kind: Job["kind"],
    record: string,
    day: string,
    fire: number,
    revision: string,
  ) {
    if (fire > now)
      jobs.push({
        id: ["dayos-calendar", kind, record, fire, revision].join("-"),
        scope: "calendar",
        kind,
        record,
        day,
        fire,
        revision,
        snoozed: 0,
      });
  }
  const through = plus(today, 366);
  for (const e of events(sql, through)) {
    if (!e.offsets.length) continue;
    let count = 0;
    for (const { day } of occurrences(e, today, through)) {
      if (count >= 64) break;
      for (const offset of e.offsets) {
        add(
          "Event",
          e.id,
          day,
          eventFire(day, e.starts, offset),
          String(e.updated),
        );
        count++;
      }
    }
  }
  for (let i = 0; i < 14; i++) {
    const day = plus(today, i);
    for (const [kind, time] of [
      ["Morning", p.morning],
      ["Evening", p.evening],
      ["Overdue", p.overdue],
    ] as const) {
      if (
        time &&
        (kind !== "Overdue" ||
          current(sql, { kind, day, record: "", revision: time }))
      )
        add(kind, "", day, new Date(day + "T" + time).getTime(), time);
    }
  }
  return jobs.sort((a, b) => a.fire - b.fire).slice(0, 64);
}
export function snooze(sql: DB, j: Job, now: number) {
  if (!current(sql, j) || j.state === "Cancelled" || j.state === "Dismissed")
    throw new InputError("Reminder no longer active.");
  sql.withTransactionSync(() => {
    sql.runSync(
      "UPDATE notification_jobs SET fire=?,snoozed=1,state='Pending' WHERE id=?",
      quiet(now + 600000, prefs(sql)),
      j.id,
    );
    history(sql, j.id, "Snoozed");
  });
}
export function dismiss(sql: DB, id: string) {
  sql.runSync("UPDATE notification_jobs SET state='Dismissed' WHERE id=?", id);
  history(sql, id, "Dismissed");
}
function channel(j: Job) {
  return j.scope === "routine"
    ? "calendar"
    : j.scope === "budget"
      ? "finance"
      : j.scope;
}
export async function reconcile(
  sql: DB,
  scope: Scope,
  jobs: Job[],
  granted: boolean,
  now = Date.now(),
) {
  const config = prefs(sql),
    prefix = "dayos-" + scope + "-";
  const existing = await N.getAllScheduledNotificationsAsync();
  const privateAlerts = local(sql).privateAlerts;
  const generic = "Open the app to review a reminder.";
  const privacyChanged = new Set(
    existing
      .filter(
        (r) =>
          r.content?.body && (r.content.body === generic) !== privateAlerts,
      )
      .map((r) => r.identifier),
  );
  const native = new Set(
    existing.map((r) => r.identifier).filter((id) => id.startsWith(prefix)),
  );
  const records = sql.getAllSync<Job>(
    "SELECT * FROM notification_jobs WHERE scope=? AND (state IN ('Scheduled','Pending') OR fire>?)",
    scope,
    now,
  );
  const saved = new Map(records.map((j) => [j.id, j]));
  const desired = new Map<string, Job>();
  if (granted) {
    for (const j of jobs) {
      const prev = saved.get(j.id);
      if (prev?.state === "Dismissed" || prev?.snoozed) continue;
      desired.set(j.id, { ...j, nominal: j.fire, fire: quiet(j.fire, config) });
    }
    for (const j of records) {
      if (j.fire <= now || j.state === "Dismissed" || j.state === "Cancelled")
        continue;
      if (
        (j.snoozed ||
          scope === "budget" ||
          (!desired.has(j.id) && (j.nominal ?? 0) <= now)) &&
        current(sql, j)
      )
        desired.set(j.id, { ...j, fire: quiet(j.fire, config) });
    }
  }
  // Multiple offsets for one occurrence can land at the same quiet-hours boundary.
  if (scope === "calendar") {
    const slot = (j: Job) =>
      JSON.stringify([j.record, j.revision, j.day, j.fire]);
    const blocked = new Set(
      records
        .filter(
          (j) => j.kind === "Event" && (j.state === "Dismissed" || j.snoozed),
        )
        .map((j) => slot({ ...j, fire: quiet(j.nominal ?? j.fire, config) })),
    );
    const chosen = new Map<string, Job>();
    for (const j of desired.values()) {
      if (j.kind !== "Event") continue;
      const key = slot(j),
        prior = chosen.get(key);
      if (
        (!j.snoozed && blocked.has(key)) ||
        (prior && (prior.nominal ?? prior.fire) <= (j.nominal ?? j.fire))
      ) {
        desired.delete(j.id);
        continue;
      }
      if (prior) desired.delete(prior.id);
      chosen.set(key, j);
    }
  }
  for (const id of native) {
    const next = desired.get(id),
      prev = saved.get(id);
    // Android may still have a due timer queued when the foreground timer finishes.
    if (
      granted &&
      scope === "routine" &&
      !next &&
      id.startsWith(prefix + "focus-")
    ) {
      const queued =
        prev ??
        sql.getFirstSync<Job>("SELECT * FROM notification_jobs WHERE id=?", id);
      if (
        queued &&
        (queued.state === "Scheduled" || queued.state === "Elapsed") &&
        queued.fire <= now &&
        current(sql, queued)
      )
        continue;
    }
    if (
      !next ||
      privacyChanged.has(id) ||
      prev?.fire !== next.fire ||
      prev.state === "Pending"
    ) {
      await N.cancelScheduledNotificationAsync(id);
      native.delete(id);
    }
  }
  for (const old of records) {
    if (desired.has(old.id) || !["Pending", "Scheduled"].includes(old.state!))
      continue;
    const state = old.fire <= now ? "Elapsed" : "Cancelled";
    sql.runSync(
      "UPDATE notification_jobs SET state=? WHERE id=? AND fire=? AND state=?",
      state,
      old.id,
      old.fire,
      old.state!,
    );
  }
  let failed = false;
  for (const j of desired.values()) {
    if (native.has(j.id) || lookup(sql, j.id)?.state === "Dismissed") continue;
    sql.runSync(
      "INSERT INTO notification_jobs(id,scope,kind,record,day,fire,nominal,state,revision,snoozed) VALUES(?,?,?,?,?,?,?,'Pending',?,?) ON CONFLICT(id) DO UPDATE SET nominal=excluded.nominal,fire=excluded.fire,state='Pending',revision=excluded.revision,snoozed=excluded.snoozed",
      j.id,
      j.scope,
      j.kind,
      j.record,
      j.day,
      j.fire,
      j.nominal ?? j.fire,
      j.revision,
      j.snoozed,
    );
    try {
      await N.scheduleNotificationAsync({
        identifier: j.id,
        content: {
          title: "DayOS",
          sound: "default",
          body: privateAlerts
            ? generic
            : j.kind === "Budget"
              ? "A budget reached " + j.revision + "%."
              : bodies[j.kind],
          categoryIdentifier: "dayos_" + j.kind,
          data: { job: j.id },
        },
        trigger: {
          type: N.SchedulableTriggerInputTypes.DATE,
          date: new Date(j.fire),
          channelId: channel(j),
        },
      });
    } catch {
      // Keep this job pending for retry without starving the rest of the batch.
      failed = true;
      continue;
    }
    if (
      sql.runSync(
        "UPDATE notification_jobs SET state='Scheduled' WHERE id=? AND state='Pending' AND fire=?",
        j.id,
        j.fire,
      ).changes
    )
      history(sql, j.id, "Scheduled");
  }
  if (failed) throw new Error("Some reminders could not be scheduled.");
}
export function syncCalendar(sql: DB) {
  return withReminderQueue(async () => {
    const allowed =
      (await N.getPermissionsAsync()).granted && enabled(sql, "calendar");
    await reconcile(
      sql,
      "calendar",
      allowed ? calendarJobs(sql, Date.now()) : [],
      allowed,
    );
  });
}
let configured: Promise<void> | undefined;
export function channels() {
  return (configured ??= setupChannels().catch((e) => {
    configured = undefined;
    throw e;
  }));
}
async function setupChannels() {
  for (const [id, name] of [
    ["task", "Tasks"],
    ["calendar", "Calendar & daily planning"],
    ["finance", "Finance"],
  ] as const)
    await N.setNotificationChannelAsync(id, {
      name,
      importance:
        id === "calendar" ? AndroidImportance.HIGH : AndroidImportance.DEFAULT,
      sound: "default",
      enableVibrate: true,
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
  for (const kind of Object.keys(bodies)) {
    const actions = [
      ["snooze", "Snooze 10 min"],
      ["dismiss", "Dismiss"],
    ];
    if (kind === "Task") actions.unshift(["complete", "Mark complete"]);
    if (kind === "Payment") actions.unshift(["pay", "Mark paid"]);
    await N.setNotificationCategoryAsync(
      "dayos_" + kind,
      actions.map(([id, title]) => ({
        identifier: id!,
        buttonTitle: title!,
        options: { opensAppToForeground: true },
      })),
    );
  }
}

export function routineJobs(sql: DB, now: number) {
  const day = localDay(new Date(now)),
    jobs: Job[] = [];
  const s = active(sql),
    end = s && deadline(s);
  if (s?.alerts && end && end > now)
    jobs.push({
      id: "dayos-routine-focus-" + s.id + "-" + end,
      scope: "routine",
      kind: "Focus",
      record: s.id,
      day: localDay(new Date(end)),
      fire: end,
      revision: String(end),
      snoozed: 0,
    });
  const reminders: Job[] = [];
  for (const r of scheduled(sql, day, plus(day, 29))) {
    const h = r.habit;
    if (!h.reminder || r.done || h.status !== "Active") continue;
    const fire = new Date(r.day + "T" + h.reminder).getTime();
    if (fire > now)
      reminders.push({
        id: "dayos-routine-habit-" + h.id + "-" + fire,
        scope: "routine",
        kind: "Habit",
        record: h.id,
        day: r.day,
        fire,
        revision: h.reminder,
        snoozed: 0,
      });
  }
  return jobs.concat(reminders.sort((a, b) => a.fire - b.fire).slice(0, 48));
}
export function syncRoutines(sql: DB) {
  return withReminderQueue(async () => {
    const allowed =
      (await N.getPermissionsAsync()).granted && enabled(sql, "routine");
    await reconcile(
      sql,
      "routine",
      allowed ? routineJobs(sql, Date.now()) : [],
      allowed,
    );
  });
}
