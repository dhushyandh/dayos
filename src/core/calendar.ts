import { localDay } from "./session";
import { scheduled } from "./habits";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { dateValid, InputError } from "./ledger";
import { days, plus, nextDue, plans } from "./planning";
import { following, colours, rules } from "./tasks";
export const categories = [
  "Event",
  "Meeting",
  "Appointment",
  "Interview",
  "Time block",
  "Reminder",
  "Habit",
] as const;
export const leads = {
  "At start": 0,
  "10 min": 10,
  "30 min": 30,
  "1 hour": 60,
  "1 day": 1440,
};
export type Lead = keyof typeof leads;
export const times = Object.keys(leads) as Lead[];
export type EventDraft = {
  title: string;
  description: string;
  location: string;
  category: (typeof categories)[number];
  colour: (typeof colours)[number];
  project: string | null;
  start: string;
  end: string;
  starts: string;
  ends: string;
  repeat: (typeof rules)[number];
  offsets: Lead[];
};
export function eventFire(day: string, starts: string, offset: Lead) {
  const at = new Date(day + "T" + (starts || "09:00"));
  if (offset === "1 day") at.setDate(at.getDate() - 1);
  else at.setMinutes(at.getMinutes() - leads[offset]);
  return at.getTime();
}
export function checkEventReminders(
  d: EventDraft,
  prior?: EventDraft,
  now = Date.now(),
) {
  if (d.repeat !== "Never") return;
  for (const lead of d.offsets) {
    if (
      prior?.repeat === d.repeat &&
      prior.start === d.start &&
      prior.starts === d.starts &&
      prior.offsets.includes(lead)
    )
      continue;
    if (eventFire(d.start, d.starts, lead) <= now)
      throw new InputError(
        "The " +
          lead +
          " reminder has passed. Change the event time or remove that reminder.",
      );
  }
}
export type EventRow = EventDraft & { id: string; updated: number };
export function fresh(day: string, lead = "Off"): EventDraft {
  return {
    title: "",
    description: "",
    location: "",
    category: "Event",
    colour: "Clay",
    project: null,
    start: day,
    end: day,
    starts: "09:00",
    ends: "10:00",
    repeat: "Never",
    offsets: times.filter((x) => x === lead),
  };
}
// Alarms use calendar storage so edits, deletion, snooze and backup stay in sync.
export function alarmDraft(d: EventDraft): EventDraft {
  if (!dateValid(d.start) || !clock(d.starts))
    throw new InputError("Choose a date and time.");
  const end = new Date(d.start + "T" + d.starts);
  end.setTime(end.getTime() + 60000);
  return {
    ...d,
    category: "Reminder",
    end: localDay(end),
    ends: end.toTimeString().slice(0, 5),
    offsets: ["At start"],
  };
}
export function suggestSlot(d: EventDraft, now = Date.now()): EventDraft {
  if (d.start !== localDay(new Date(now)) || !d.starts || d.start !== d.end)
    return d;
  const lead = Math.max(0, ...d.offsets.map((x) => leads[x]));
  const at = new Date(Math.ceil((now + (lead + 15) * 60000) / 900000) * 900000);
  if (
    localDay(at) !== d.start ||
    at.getTime() <= new Date(d.start + "T" + d.starts).getTime()
  )
    return d;
  const end = new Date(at.getTime() + 3600000);
  return {
    ...d,
    starts: at.toTimeString().slice(0, 5),
    end: localDay(end),
    ends: end.toTimeString().slice(0, 5),
  };
}
export function events(sql: DB, through: string) {
  return sql
    .getAllSync<Omit<EventRow, "offsets"> & { offsets: string }>(
      "SELECT *,repeat_rule AS repeat FROM events WHERE start<=?",
      through,
    )
    .map((e) => ({ ...e, offsets: JSON.parse(e.offsets) as Lead[] }));
}
export const clock = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export function validate(d: EventDraft) {
  if (!d.title.trim() || d.title.trim().length > 160)
    throw new InputError("Enter a title up to 160 characters.");
  if (
    ![d.start, d.end].every(
      (s) => dateValid(s) && s >= "1900-01-01" && s <= "2199-12-31",
    ) ||
    d.end < d.start
  )
    throw new InputError("Check both dates and their order.");
  if (d.starts || d.ends) {
    for (const [day, time] of [
      [d.start, d.starts],
      [d.end, d.ends],
    ] as const) {
      if (
        !clock(time) ||
        new Date(day + "T" + time).toTimeString().slice(0, 5) !== time
      )
        throw new InputError("Use a valid local time in HH:mm.");
    }
    if (d.start === d.end && d.starts >= d.ends)
      throw new InputError("Choose an end time after the start.");
  } else if (d.category === "Time block")
    throw new InputError("Time blocks need start and end times.");
  if (
    !categories.includes(d.category) ||
    !rules.includes(d.repeat) ||
    !colours.includes(d.colour) ||
    d.offsets.some((x) => !times.includes(x))
  )
    throw new InputError("Check event options.");
  if (d.repeat !== "Never" && days(d.start, d.end) > 366)
    throw new InputError("Shorten the repeating event to one year.");
}
export function saveEvent(sql: DB, d: EventDraft, prior?: EventRow) {
  validate(d);
  const id = prior?.id ?? randomUUID(),
    now = Math.max(Date.now(), (prior?.updated ?? 0) + 1);
  const fields = [
    d.title.trim(),
    d.description,
    d.location,
    d.category,
    d.colour,
    d.project || null,
    d.start,
    d.end,
    d.starts,
    d.ends,
    d.repeat,
    JSON.stringify([...new Set(d.offsets)]),
    now,
  ];
  if (prior) {
    if (
      !sql.runSync(
        "UPDATE events SET title=?,description=?,location=?,category=?,colour=?,project=?,start=?,end=?,starts=?,ends=?,repeat_rule=?,offsets=?,updated=? WHERE id=? AND updated=?",
        ...fields,
        id,
        prior.updated,
      ).changes
    )
      throw new InputError("Event changed. Open it again.");
  } else
    sql.runSync(
      "INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id,
      ...fields,
      now,
    );
  return id;
}
export function removeEvent(sql: DB, e: EventRow) {
  if (
    !sql.runSync("DELETE FROM events WHERE id=? AND updated=?", e.id, e.updated)
      .changes
  )
    throw new InputError("Event already changed.");
}
export function occurrences(d: EventDraft, from: string, to: string) {
  const span = days(d.start, d.end),
    first = plus(from, -span),
    result: { day: string; last: string }[] = [];
  let day = d.start;
  if (day < first) {
    if (d.repeat === "Daily") day = first;
    if (d.repeat === "Weekly")
      day = plus(day, 7 * Math.ceil(days(day, first) / 7));
    if (d.repeat === "Weekdays")
      day = following(plus(first, -1), "Weekdays", d.start);
  }
  while (day && day <= to) {
    if (day >= first) result.push({ day, last: plus(day, span) });
    day = following(day, d.repeat, d.start);
  }
  return result;
}
export function conflicts(sql: DB, d: EventDraft, id?: string) {
  validate(d);
  if (!d.starts) return [];
  const to = d.repeat === "Never" ? d.end : plus(d.end, 366);
  const blocks = (e: EventDraft) =>
    occurrences(e, d.start, to).map((o) => ({
      a: o.day + e.starts,
      b: o.last + e.ends,
    }));
  const wanted = blocks(d);
  const hits = events(sql, to)
    .filter(
      (e) =>
        e.id !== id &&
        e.starts &&
        blocks(e).some((r) => wanted.some((w) => w.a < r.b && r.a < w.b)),
    )
    .map((e) => e.title);
  if (wanted.some((w, i) => i > 0 && wanted[i - 1]!.b > w.a))
    hits.push("Another occurrence of this event");
  return hits;
}
export type Item = {
  block?: { start: number; end: number };
  day: string;
  id: string;
  title: string;
  time: string;
  kind: "Event" | "Task" | "Payment" | "Habits" | "Freelance";
  detail: string;
  colour: EventDraft["colour"];
};
export function agenda(sql: DB, from: string, to: string, query = "") {
  const rows: Item[] = [];
  for (const p of sql.getAllSync<{
    id: string;
    name: string;
    deadline: string;
  }>(
    "SELECT id,name,deadline FROM projects JOIN freelance_projects ON project=id WHERE status<>'Finished' AND deadline BETWEEN ? AND ?",
    from,
    to,
  ))
    rows.push({
      id: p.id,
      day: p.deadline,
      title: p.name,
      kind: "Freelance",
      detail: "Project deadline",
      colour: "Clay",
      time: "",
    });
  const projects = new Map(
    sql
      .getAllSync<{ id: string; name: string }>("SELECT id,name FROM projects")
      .map((p) => [p.id, p.name]),
  );
  for (const e of events(sql, to)) {
    const detail = [
      e.category,
      projects.get(e.project ?? ""),
      e.location,
      e.repeat === "Never" ? "" : e.repeat,
    ]
      .filter(Boolean)
      .join(" · ");
    if (
      ![detail, e.title, e.description]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      continue;
    for (const { day, last } of occurrences(e, from, to)) {
      for (
        let x = day < from ? from : day;
        x <= to && x <= last;
        x = plus(x, 1)
      ) {
        if (day !== last && x === last && e.ends === "00:00") continue;
        const time = !e.starts
          ? ""
          : day === last
            ? e.starts + " – " + e.ends
            : x === day
              ? e.starts + " →"
              : x === last
                ? "Until " + e.ends
                : "";
        rows.push({
          day: x,
          time,
          id: e.id,
          title: e.title,
          kind: "Event",
          block: e.starts
            ? {
                start: new Date(day + "T" + e.starts).getTime(),
                end: new Date(last + "T" + e.ends).getTime(),
              }
            : undefined,
          detail,
          colour: e.colour,
        });
      }
    }
  }
  for (const t of sql.getAllSync<{ id: string; title: string; day: string }>(
    "SELECT e.id,e.body title,d.due day FROM entries e JOIN task_details d ON e.id=d.id WHERE e.done=0 AND d.status<>'Cancelled' AND d.due BETWEEN ? AND ?",
    from,
    to,
  ))
    rows.push({
      ...t,
      kind: "Task",
      detail: "Task due",
      colour: "Sage",
      time: "",
    });
  for (const { day, habit, amount, target } of scheduled(sql, from, to)) {
    rows.push({
      day,
      id: habit.id,
      title: habit.name,
      kind: "Habits",
      detail: "Habit · " + amount + "/" + target,
      colour: habit.colour,
      time: habit.reminder,
    });
  }
  for (const p of plans(sql)) {
    if (p.state !== "Active") continue;
    let day: string | null = p.due;
    while (day && day <= to) {
      if (day >= from)
        rows.push({
          day,
          id: p.id,
          title: p.name,
          detail: p.kind + " due",
          kind: "Payment",
          time: "",
          colour: "Lavender",
        });
      day = nextDue(day, p.cycle, p.anchor);
    }
  }
  return rows
    .filter(
      (r) =>
        r.kind === "Event" ||
        (r.title + " " + r.detail)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
}
