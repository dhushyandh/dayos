import type { SQLiteDatabase as DB } from "expo-sqlite";
import { visible, type Appearance, type Widget } from "./appearance";
import { agenda } from "./calendar";
import { scheduled } from "./habits";
import { tasks, overdueCount } from "./tasks";

// Module choices seed the default dashboard. Only explicit widget
// customization should hide sections once their underlying records exist.
export function homeWidgets(sql: DB, style: Appearance, modules: string[]) {
  const result = visible(style, modules);
  if (style.widgets) return result;
  const candidates: [Widget, string][] = [
    [
      "Agenda",
      "SELECT 1 FROM events UNION ALL SELECT 1 FROM freelance_projects LIMIT 1",
    ],
    ["Tasks", "SELECT 1 FROM task_details LIMIT 1"],
    ["Habits", "SELECT 1 FROM habits WHERE status='Active' LIMIT 1"],
    ["Savings", "SELECT 1 FROM goals LIMIT 1"],
    [
      "Notes",
      "SELECT 1 FROM notebook WHERE trashed IS NULL AND archived=0 LIMIT 1",
    ],
  ];
  for (const [name, query] of candidates)
    if (!result.includes(name) && sql.getFirstSync(query)) result.push(name);
  return result;
}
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
    late: overdueCount(sql, day),
  };
}
export function routines(sql: DB, day: string) {
  const rows = scheduled(sql, day, day).filter(
    (r) => r.habit.status === "Active",
  );
  return { rows, done: rows.filter((r) => r.done).length };
}
export function reminders(sql: DB, now: number, limit = 2) {
  return sql.getAllSync<{ id: string; title: string; fire: number }>(
    `SELECT j.id,coalesce(e.body,v.title,h.name,g.name,o.name,j.kind) title,j.fire FROM notification_jobs j
 LEFT JOIN entries e ON j.kind='Task' AND e.id=j.record
 LEFT JOIN events v ON j.kind='Event' AND v.id=j.record
 LEFT JOIN habits h ON j.kind='Habit' AND h.id=j.record
 LEFT JOIN goals g ON j.kind='Goal' AND g.id=j.record
 LEFT JOIN obligations o ON j.kind='Payment' AND o.id=j.record
 WHERE j.state IN ('Scheduled','Pending') AND j.fire>? ORDER BY j.fire,j.id LIMIT ?`,
    now,
    limit,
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
