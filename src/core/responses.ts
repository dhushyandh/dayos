import type { SQLiteDatabase as DB } from "expo-sqlite";
import { history, lookup, dismiss, snooze, current } from "./notices";
import { useSheet } from "./session";
export function respond(sql: DB, id: string, action: string) {
  const j = lookup(sql, id);
  if (!j || j.state === "Cancelled" || j.state === "Dismissed") return;
  if (action === "dismiss") {
    dismiss(sql, id);
    return;
  }
  if (action === "snooze") {
    snooze(sql, j, Date.now());
    return;
  }
  history(sql, id, "Opened");
  const { editor } = useSheet.getState();
  if (j.kind === "Focus") return editor("Focus", j.record);
  if (j.kind === "Habit") return editor("Habits", j.record, undefined, j.day);
  if (
    current(sql, j) &&
    (j.kind === "Event" || (j.kind === "Task" && action !== "complete"))
  )
    editor(j.kind, j.record);
  else editor("Notice", id);
}
