import { enabled, local } from "./local";
import { reconcile, Job, quiet, prefs, history } from "./notices";
import * as N from "expo-notifications";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { plans, goals, nextDue } from "./planning";
import { crossings } from "./insights";

const prefix = "dayos-finance-";
export function reminderQueue(sql: DB, today: string, now: number) {
  const jobs: {
    identifier: string;
    date: Date;
    goal: boolean;
    id: string;
    day: string;
  }[] = [];
  function add(id: string, day: string, goal: boolean) {
    const date = new Date(day + "T09:00:00");
    if (date.getTime() > now)
      jobs.push({
        id,
        day,
        identifier: prefix + id + "-" + date.getTime(),
        date,
        goal,
      });
  }
  for (const p of plans(sql)) {
    if (!p.reminder || p.state !== "Active") continue;
    let day: string | null = p.due;
    while (day && day < today) day = nextDue(day, p.cycle, p.anchor);
    for (let i = 0; i < 4 && day; i++) {
      add(p.id, day, false);
      day = nextDue(day, p.cycle, p.anchor);
    }
  }
  for (const g of goals(sql, today))
    if (g.reminder && g.remaining > 0n) add(g.id, g.due, true);
  return jobs.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 48);
}
let pending = Promise.resolve();
export function syncReminders(sql: DB, today: string) {
  pending = pending
    .catch(() => {})
    .then(async () => {
      const granted =
        (await N.getPermissionsAsync()).granted && enabled(sql, "finance");
      const queue = granted ? reminderQueue(sql, today, Date.now()) : [];
      await reconcile(
        sql,
        "finance",
        queue.map((j) => ({
          id: j.identifier,
          scope: "finance",
          kind: j.goal ? "Goal" : "Payment",
          record: j.id,
          day: j.day,
          revision: "",
          fire: j.date.getTime(),
          snoozed: 0,
        })),
        granted,
      );
      if (
        sql.getFirstSync(
          "SELECT 1 FROM notification_jobs WHERE scope='budget' AND state IN ('Scheduled','Pending')",
        )
      )
        await reconcile(sql, "budget", [], granted);
      if (!granted) return;
      for (const t of crossings(sql, today)) {
        const claimed = sql.runSync(
          "INSERT OR IGNORE INTO budget_notices VALUES(?,?,?)",
          t.id,
          t.threshold,
          Date.now(),
        );
        if (!claimed.changes) continue;
        try {
          const job: Job = {
            id: "dayos-budget-" + t.id + "-" + t.threshold,
            scope: "budget",
            kind: "Budget",
            record: t.id,
            day: today,
            revision: String(t.threshold),
            fire: Date.now() + 1000,
            snoozed: 0,
          };
          if (quiet(job.fire, prefs(sql)) !== job.fire)
            await reconcile(sql, "budget", [job], true);
          else {
            sql.runSync(
              "INSERT INTO notification_jobs(id,scope,kind,record,day,fire,state,revision) VALUES(?,?,?,?,?,?,'Elapsed',?) ON CONFLICT(id) DO UPDATE SET state='Elapsed'",
              job.id,
              job.scope,
              job.kind,
              job.record,
              job.day,
              Date.now(),
              job.revision,
            );
            await N.scheduleNotificationAsync({
              identifier: job.id,
              content: {
                title: "DayOS",
                body: local(sql).privateAlerts
                  ? "Open the app to review a reminder."
                  : "A budget reached " + t.threshold + "%.",
                categoryIdentifier: "dayos_Budget",
                data: { job: job.id },
              },
              trigger: { channelId: "finance" },
            });
            history(sql, job.id, "Requested");
          }
        } catch (e) {
          sql.runSync(
            "DELETE FROM budget_notices WHERE budget=? AND threshold=?",
            t.id,
            t.threshold,
          );
          throw e;
        }
      }
    });
  return pending;
}
