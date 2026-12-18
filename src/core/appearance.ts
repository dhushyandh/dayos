import type { SQLiteDatabase as DB } from "expo-sqlite";
import { z } from "zod";
import { plus } from "./planning";
export const widgets = [
  "Agenda",
  "Tasks",
  "Habits",
  "Focus",
  "Balances",
  "Payments",
  "Savings",
  "Notes",
  "Reminders",
  "Deadlines",
  "Review",
] as const;
export type Widget = (typeof widgets)[number];
export const accents = [
  "Terracotta",
  "Sage",
  "Sky",
  "Lavender",
  "Clay",
] as const;
export const format = z.object({
  accent: z.enum(accents),
  density: z.enum(["Airy", "Compact"]),
  motion: z.enum(["System", "Reduced"]),
  balances: z.enum(["Visible", "Hidden"]),
  first_day: z.enum(["Monday", "Sunday"]),
  clock: z.enum(["24-hour", "12-hour"]),
  widgets: z
    .array(z.enum(widgets))
    .max(widgets.length)
    .refine((a) => new Set(a).size === a.length)
    .nullable(),
  backup_days: z
    .number()
    .int()
    .refine((n) => [0, 7, 30].includes(n)),
});
export type Appearance = z.infer<typeof format>;
export const defaults: Appearance = {
  accent: "Terracotta",
  density: "Airy",
  motion: "System",
  balances: "Visible",
  first_day: "Monday",
  clock: "24-hour",
  widgets: null,
  backup_days: 7,
};
export function appearance(sql: DB) {
  const row = sql.getFirstSync<
    Omit<Appearance, "widgets"> & { widgets: string | null }
  >("SELECT * FROM appearance WHERE id=1");
  if (!row) throw Error("Missing preferences");
  return format.parse({
    ...row,
    widgets: row.widgets === null ? null : JSON.parse(row.widgets),
  });
}
export function customize(sql: DB, value: Appearance) {
  const d = format.parse(value);
  sql.runSync(
    "UPDATE appearance SET accent=?,density=?,motion=?,balances=?,first_day=?,clock=?,widgets=?,backup_days=? WHERE id=1",
    d.accent,
    d.density,
    d.motion,
    d.balances,
    d.first_day,
    d.clock,
    d.widgets ? JSON.stringify(d.widgets) : null,
    d.backup_days,
  );
}
export function visible(d: Appearance, modules: string[]): Widget[] {
  if (d.widgets) return d.widgets;
  if (modules.includes("Finance") && modules.includes("Planner")) {
    const result: Widget[] = [
      "Balances",
      "Agenda",
      "Tasks",
      "Savings",
      "Habits",
      "Focus",
      "Reminders",
      "Payments",
    ];
    if (modules.includes("Notes")) result.push("Notes");
    return result;
  }
  return [
    "Focus",
    ...modules.flatMap((m) =>
      m === "Planner"
        ? (["Agenda", "Tasks", "Habits"] as Widget[])
        : m === "Finance"
          ? (["Balances", "Payments"] as Widget[])
          : (["Notes"] as Widget[]),
    ),
  ];
}
export function weekStart(day: string, first: Appearance["first_day"]) {
  return plus(
    day,
    -(
      (new Date(day + "T00:00Z").getUTCDay() + (first === "Sunday" ? 0 : 6)) %
      7
    ),
  );
}
export function clockText(text: string, clock: Appearance["clock"]) {
  return clock === "24-hour"
    ? text
    : text.replace(
        /\b([01]\d|2[0-3]):([0-5]\d)\b/g,
        (_, h, m) =>
          String(+h % 12 || 12) + ":" + m + (+h < 12 ? " am" : " pm"),
      );
}
export function backupDue(sql: DB, now: number) {
  const days = appearance(sql).backup_days;
  const last = sql.getFirstSync<{ at: number | null }>(
    "SELECT max(created) at FROM backup_history WHERE kind='Backup'",
  )?.at;
  const start =
    sql.getFirstSync<{ created: number }>("SELECT created FROM profile")
      ?.created ?? now;
  return days > 0 && now - (last ?? start) >= days * 86400000;
}
