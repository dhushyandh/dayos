import { withReminderQueue } from "./reminderQueue";
import { enabled } from "./local";
import * as N from "expo-notifications";
import type { SQLiteDatabase } from "expo-sqlite";
import { reminderJobs } from "./tasks";
import { reconcile } from "./notices";
export function syncTaskReminders(sql: SQLiteDatabase) {
  return withReminderQueue(async () => {
    const allowed =
      (await N.getPermissionsAsync()).granted && enabled(sql, "task");
    const jobs = allowed ? reminderJobs(sql, Date.now()) : [];
    await reconcile(
      sql,
      "task",
      jobs.map((j) => ({
        id: j.identifier,
        scope: "task",
        kind: "Task",
        record: j.id,
        day: j.due,
        revision: j.remind,
        fire: j.date.getTime(),
        snoozed: 0,
      })),
      allowed,
    );
  });
}
