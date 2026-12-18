import type { SQLiteDatabase as DB } from "expo-sqlite";
import * as Notifications from "expo-notifications";
import { clearWorkspace } from "./dataMaintenance";
import { withReminderQueue } from "./reminderQueue";

// All native notifications belong to DayOS. Complete cancellation before the
// transaction so a native cancellation failure doesn't erase the user's data.
// A cancelled/failed operation is followed by the caller refreshing reminders.
export function clearRecords(sql: DB, ready: () => boolean) {
  return withReminderQueue(async () => {
    if (!ready()) return false;
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    await Notifications.clearLastNotificationResponseAsync();
    if (!ready()) return false;
    clearWorkspace(sql);
    return true;
  });
}
