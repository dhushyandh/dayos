import type { SQLiteDatabase as DB } from "expo-sqlite";
import { visible, type Appearance, type Widget } from "./appearance";
import { plus } from "./planning";
import { localDay } from "./session";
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
const reminderSources = `FROM notification_jobs j
 LEFT JOIN entries e ON j.kind='Task' AND e.id=j.record
 LEFT JOIN events v ON j.kind='Event' AND v.id=j.record
 LEFT JOIN habits h ON j.kind='Habit' AND h.id=j.record
 LEFT JOIN goals g ON j.kind='Goal' AND g.id=j.record
 LEFT JOIN obligations o ON j.kind='Payment' AND o.id=j.record`;
const reminderName = `coalesce(e.body,v.title,h.name,g.name,o.name,CASE j.kind
 WHEN 'Morning' THEN 'Plan your day' WHEN 'Evening' THEN 'Evening review'
 WHEN 'Overdue' THEN 'Review overdue tasks' WHEN 'Focus' THEN 'Focus timer'
 ELSE j.kind END) title`;
type Reminder = { id: string; title: string; fire: number };
export function reminders(sql: DB, now: number, limit?: number): Reminder[];
export function reminders(
  sql: DB,
  now: number,
  limit: number,
  detailed: true,
): (Reminder & { kind: string; state: string })[];
export function reminders(sql: DB, now: number, limit = 2, detailed = false) {
  return sql.getAllSync<Reminder>(
    `SELECT j.id,${reminderName},j.fire${detailed ? ",j.kind,j.state" : ""} ${reminderSources}
 WHERE j.state IN ('Scheduled','Pending') AND j.fire>? ORDER BY j.fire,j.id LIMIT ?`,
    now,
    limit,
  );
}
export function alertHistory(sql: DB, limit: number, onlyUnread: boolean) {
  return sql.getAllSync<{
    id: number;
    job: string;
    created: number;
    seen: number;
    kind: string;
    title: string;
    action: string;
  }>(
    `SELECT a.id,a.job,a.created,a.action,j.kind,${reminderName},r.id IS NOT NULL seen ${reminderSources}
 JOIN notification_history a ON a.job=j.id LEFT JOIN history_reads r ON r.id=a.id
 WHERE (?=0 OR r.id IS NULL) ORDER BY a.created DESC,a.id DESC LIMIT ?`,
    Number(onlyUnread),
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

// Offer one option, never reserve time or change a deadline without user action.
export function nextAction(
  sql: DB,
  items: ReturnType<typeof schedule>,
  now: number,
) {
  const day = localDay(new Date(now));
  let until = Math.min(
    now + 60 * 60000,
    new Date(plus(day, 1) + "T00:00").getTime(),
  );
  for (const { block } of items) {
    if (!block || block.end <= now) continue;
    if (block.start <= now) return null;
    until = Math.min(until, block.start);
  }
  const available = Math.floor((until - now) / 60000);
  if (available < 1) return null;
  const choice = sql.getFirstSync<{
    id: string;
    title: string;
    minutes: number;
    priority: string;
    due: string;
  }>(
    `SELECT d.id,e.body title,d.minutes,d.priority,d.due FROM task_details d JOIN entries e ON e.id=d.id
 WHERE e.done=0 AND d.status<>'Cancelled' AND d.due<>'' AND d.due<=? AND d.start<=? AND d.minutes BETWEEN 1 AND ?
 ORDER BY CASE d.priority WHEN 'Urgent' THEN 0 WHEN 'High' THEN 1 WHEN 'Normal' THEN 2 ELSE 3 END,d.due,d.position,d.id LIMIT 1`,
    day,
    day,
    available,
  );
  return choice ? { ...choice, available } : null;
}
