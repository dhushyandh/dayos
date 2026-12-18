import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { dateValid, InputError } from "./ledger";
import { days, plus } from "./planning";
import { colours } from "./tasks";

export const weekdays = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;
export const frequencies = ["Daily", "Weekly", "Custom"] as const;
export const symbols = [
  "Book",
  "Sun",
  "Leaf",
  "Heart",
  "Water",
  "Walk",
] as const;
export const appearances = ["Flame", "Number", "Ring"] as const;
export type Appearance = (typeof appearances)[number];
export const weekday = (day: string) =>
  (new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7;
export const monday = (day: string) => plus(day, -weekday(day));
export type HabitDraft = {
  name: string;
  description: string;
  icon: (typeof symbols)[number];
  colour: (typeof colours)[number];
  frequency: (typeof frequencies)[number];
  weekdays: number;
  target: number;
  reminder: string;
  start: string;
};
export type Habit = HabitDraft & {
  id: string;
  status: "Active" | "Paused" | "Archived";
  created: number;
  updated: number;
};
export function blankHabit(day: string): HabitDraft {
  return {
    name: "",
    description: "",
    icon: "Leaf",
    colour: "Sage",
    frequency: "Daily",
    weekdays: 1 << weekday(day),
    target: 1,
    reminder: "",
    start: day,
  };
}
export function habits(sql: DB) {
  return sql.getAllSync<Habit>("SELECT * FROM habits ORDER BY created,id");
}
function habit(sql: DB, id: string) {
  const h = sql.getFirstSync<Habit>("SELECT * FROM habits WHERE id=?", id);
  if (!h) throw new InputError("Habit unavailable.");
  return h;
}
function recordRule(sql: DB, h: Habit, today: string, first = false) {
  const from = first || today < h.start ? h.start : today;
  sql.runSync(
    "INSERT INTO habit_rules VALUES(?,?,?,?) ON CONFLICT(habit,day) DO UPDATE SET mask=excluded.mask,target=excluded.target",
    h.id,
    from,
    h.status === "Active" ? h.weekdays : 0,
    h.target,
  );
}
export function saveHabit(
  sql: DB,
  d: HabitDraft,
  today: string,
  prior?: Habit,
) {
  const name = d.name.trim(),
    mask = d.frequency === "Daily" ? 127 : d.weekdays;
  if (!name || name.length > 80)
    throw new InputError("Enter a habit name of 1–80 characters.");
  if (!dateValid(d.start) || d.start < "1900-01-01" || d.start > "2199-12-31")
    throw new InputError("Enter a valid start date.");
  if (prior && d.start !== prior.start)
    throw new InputError("The original start date preserves your history.");
  if (!Number.isInteger(d.target) || d.target < 1 || d.target > 9999)
    throw new InputError("Choose a whole target from 1 to 9,999.");
  if (
    !frequencies.includes(d.frequency) ||
    !symbols.includes(d.icon) ||
    !colours.includes(d.colour)
  )
    throw new InputError("Check habit options.");
  if (
    !Number.isInteger(mask) ||
    mask < 1 ||
    mask > 127 ||
    (d.frequency === "Weekly" && (mask & (mask - 1)) !== 0)
  )
    throw new InputError("Choose your scheduled weekdays.");
  if (d.reminder && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.reminder))
    throw new InputError("Use HH:mm for reminders.");
  const id = prior?.id ?? randomUUID(),
    now = Math.max(Date.now(), (prior?.updated ?? 0) + 1);
  const fields = [
    name,
    d.description,
    d.icon,
    d.colour,
    d.frequency,
    mask,
    d.target,
    d.reminder,
  ];
  sql.withTransactionSync(() => {
    if (!prior)
      sql.runSync(
        "INSERT INTO habits VALUES(?,?,?,?,?,?,?,?,?,?,'Active',?,?)",
        id,
        ...fields,
        d.start,
        now,
        now,
      );
    else if (
      !sql.runSync(
        "UPDATE habits SET name=?,description=?,icon=?,colour=?,frequency=?,weekdays=?,target=?,reminder=?,updated=? WHERE id=? AND updated=?",
        ...fields,
        now,
        id,
        prior.updated,
      ).changes
    )
      throw new InputError("Habit changed. Open it again.");
    if (!prior || mask !== prior.weekdays || prior.target !== d.target)
      recordRule(sql, habit(sql, id), today, !prior);
  });
  return id;
}
export function changeHabit(
  sql: DB,
  h: Habit,
  status: Habit["status"],
  today: string,
) {
  sql.withTransactionSync(() => {
    if (
      !sql.runSync(
        "UPDATE habits SET status=?,updated=? WHERE id=? AND updated=?",
        status,
        Math.max(Date.now(), h.updated + 1),
        h.id,
        h.updated,
      ).changes
    )
      throw new InputError("Habit changed. Open it again.");
    recordRule(sql, { ...h, status }, today);
  });
}
type Rule = { day: string; mask: number; target: number };
type Log = { day: string; amount: number; target: number };
export type Progress = {
  day: string;
  target: number;
  amount: number;
  done: boolean;
};
export function timeline(sql: DB, id: string) {
  const rules = sql.getAllSync<Rule>(
    "SELECT * FROM habit_rules WHERE habit=? ORDER BY day DESC",
    id,
  );
  const logs = new Map(
    sql
      .getAllSync<Log>(
        "SELECT day,amount,target FROM habit_logs WHERE habit=? ORDER BY day",
        id,
      )
      .map((l) => [l.day, l]),
  );
  function at(day: string): Progress {
    const log = logs.get(day);
    const rule = rules.find((r) => r.day <= day);
    // Keep a logged day's original goal when a schedule changes.
    const target =
      log?.target ??
      (rule && rule.mask & (1 << weekday(day)) ? rule.target : 0);
    const amount = log?.amount ?? 0;
    return { day, target, amount, done: target > 0 && amount >= target };
  }
  function range(from: string, to: string) {
    const result: Progress[] = [];
    for (let day = from; day <= to; day = plus(day, 1)) result.push(at(day));
    return result;
  }
  // A seven-day span contains every weekday. Test only the edges of each rule.
  function missed(from: string, to: string) {
    let end = to;
    for (const r of rules) {
      if (end < from) break;
      if (r.day > end) continue;
      const start = from > r.day ? from : r.day;
      if (r.mask) {
        if (days(start, end) >= 6) return true;
        for (let day = start; day <= end; day = plus(day, 1))
          if (r.mask & (1 << weekday(day))) return true;
      }
      end = plus(r.day, -1);
    }
    return false;
  }
  function streak(today: string) {
    let current = 0,
      longest = 0,
      total = 0,
      previous = "";
    for (const log of logs.values()) {
      if (log.day > today) break;
      if (previous && missed(plus(previous, 1), plus(log.day, -1))) current = 0;
      if (log.amount >= log.target) {
        current++;
        total++;
      } else if (log.day < today) current = 0;
      longest = Math.max(current, longest);
      previous = log.day;
    }
    if (previous && missed(plus(previous, 1), plus(today, -1))) current = 0;
    return { current, longest, total };
  }
  return { at, range, streak };
}
export function logHabit(
  sql: DB,
  id: string,
  day: string,
  today: string,
  action: "add" | "undo" | "finish",
) {
  sql.withTransactionSync(() => {
    const h = habit(sql, id);
    if (!dateValid(day) || day > today || h.status !== "Active")
      throw new InputError("Choose an active habit and a day through today.");
    const r = timeline(sql, id).at(day);
    if (!r.target)
      throw new InputError("This habit is not scheduled that day.");
    const amount =
      action === "finish"
        ? r.target
        : action === "undo"
          ? Math.max(0, r.amount - 1)
          : Math.min(r.target, r.amount + 1);
    if (!amount)
      sql.runSync("DELETE FROM habit_logs WHERE habit=? AND day=?", id, day);
    else
      sql.runSync(
        "INSERT INTO habit_logs VALUES(?,?,?,?,?) ON CONFLICT(habit,day) DO UPDATE SET amount=excluded.amount,updated=excluded.updated",
        id,
        day,
        amount,
        r.target,
        Date.now(),
      );
  });
}
// Use the rule in effect on the selected date. A recorded target always
// wins, even if a later edit changed today's schedule.
export function habitDay(sql: DB, day: string) {
  const rows = sql.getAllSync<Habit & { amount: number; dayTarget: number }>(
    `
    SELECT h.*, COALESCE(l.amount,0) AS amount,
      COALESCE(l.target,CASE WHEN r.mask & ? THEN r.target ELSE 0 END) AS dayTarget
    FROM habits h
    LEFT JOIN habit_logs l ON l.habit=h.id AND l.day=?
    LEFT JOIN habit_rules r ON r.habit=h.id AND r.day=(
      SELECT max(day) FROM habit_rules WHERE habit=h.id AND day<=?
    )
    ORDER BY h.created,h.id`,
    1 << weekday(day),
    day,
    day,
  );
  return rows.map(({ amount, dayTarget: target, ...habit }) => ({
    habit,
    day,
    amount,
    target,
    done: target > 0 && amount >= target,
  }));
}
export function scheduled(sql: DB, from: string, to: string) {
  if (from === to) return habitDay(sql, from).filter((r) => r.target);
  return habits(sql).flatMap((h) =>
    timeline(sql, h.id)
      .range(from, to)
      .filter((p) => p.target)
      .map((p) => ({ ...p, habit: h })),
  );
}
export function setAppearance(sql: DB, a: Appearance) {
  if (!appearances.includes(a)) throw new InputError("Invalid appearance.");
  sql.runSync("UPDATE productivity_settings SET appearance=?", a);
}
