import type { SQLiteDatabase as DB } from "expo-sqlite";
import { agenda } from "./calendar";
import { scheduled } from "./habits";
import { tasks } from "./tasks";

export function schedule(sql: DB, day: string) {
  return agenda(sql, day, day).filter(
    (r) => r.kind === "Event" || r.kind === "Freelance",
  );
}
export function checklist(sql: DB, day: string) {
  const rows = tasks(sql, day, { view: "Today", manual: true });
  return {
    rows,
    done: rows.filter((r) => r.done).length,
    late: tasks(sql, day, { view: "Overdue" }).length,
  };
}
export function routines(sql: DB, day: string) {
  const rows = scheduled(sql, day, day).filter(
    (r) => r.habit.status === "Active",
  );
  return { rows, done: rows.filter((r) => r.done).length };
}
export function reminders(sql: DB, now: number) {
  return sql.getAllSync<{ id: string; title: string; fire: number }>(
    `SELECT j.id,coalesce(e.body,j.kind) title,j.fire FROM notification_jobs j
 LEFT JOIN entries e ON j.kind='Task' AND e.id=j.record
 WHERE j.state IN ('Scheduled','Pending') AND j.fire>? ORDER BY j.fire LIMIT 2`,
    now,
  );
}

// A negative category is a net refund. It cannot occupy an arc of a spending ring.
export function spendingSlices(
  groups: { label: string | null; spent: string }[],
) {
  const positive = groups
    .map((g) => ({ name: g.label ?? "Uncategorized", amount: BigInt(g.spent) }))
    .filter((g) => g.amount > 0n)
    .sort((a, b) => (a.amount > b.amount ? -1 : a.amount < b.amount ? 1 : 0));
  const total = positive.reduce((sum, g) => sum + g.amount, 0n);
  if (positive.length > 5)
    positive.push({
      name: "Others",
      amount: positive.splice(4).reduce((sum, g) => sum + g.amount, 0n),
    });
  let offset = 0,
    used = 0n;
  return {
    total,
    slices: positive.map((g) => {
      const start = offset;
      used += g.amount;
      offset = Number((used * 10000n + total / 2n) / total) / 100;
      return {
        ...g,
        start,
        length: offset - start,
        percent: Math.round(offset) - Math.round(start),
      };
    }),
  };
}

export function eventLength(time: string) {
  const match = /^(\d\d):(\d\d) – (\d\d):(\d\d)$/.exec(time);
  if (!match) return "";
  const minutes =
    (Number(match[3]) - Number(match[1])) * 60 +
    Number(match[4]) -
    Number(match[2]);
  return minutes > 0 ? minutes + " min" : "";
}
