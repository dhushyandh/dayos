import { nextAction, schedule, checklist } from "../src/core/dashboard";
import {
  local,
  saveLocal,
  enabled,
  unread,
  markRead,
  removeHistory,
} from "../src/core/local";
import type { SQLiteDatabase } from "expo-sqlite";
import { migrations } from "../src/core/migrations";
import {
  agenda,
  alarmDraft,
  suggestSlot,
  checkEventReminders,
  eventFire,
  conflicts,
  events,
  fresh,
  occurrences,
  removeEvent,
  saveEvent,
  validate,
  EventDraft,
} from "../src/core/calendar";
import {
  configure,
  prefs,
  quiet,
  calendarJobs,
  lookup,
  reconcile,
  channels,
} from "../src/core/notices";
import { respond } from "../src/core/responses";
import { useSheet } from "../src/core/session";
import { createPlan } from "../src/core/planning";
import { blank, saveTask, task } from "../src/core/tasks";
import { syncTaskReminders } from "../src/core/taskReminders";
import { syncReminders } from "../src/core/financeReminders";
import * as N from "expo-notifications";
jest.mock("expo-notifications", () => ({
  setNotificationChannelAsync: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 0 },
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date" },
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => process.getBuiltinModule("node:crypto").randomUUID(),
}));

const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
let db: InstanceType<typeof DatabaseSync>;
const sql = {
  runSync: (q: string, ...p: (string | number | null)[]) =>
    db.prepare(q).run(...p),
  getAllSync: (q: string, ...p: string[]) => db.prepare(q).all(...p),
  getFirstSync: (q: string, ...p: string[]) => db.prepare(q).get(...p),
  withTransactionSync: (fn: () => void) => {
    db.exec("BEGIN");
    try {
      fn();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  },
} as unknown as SQLiteDatabase;
const day = "2026-12-19",
  now = new Date(day + "T08:00").getTime();
function draft(update: Partial<EventDraft> = {}): EventDraft {
  return {
    ...fresh(day),
    title: "Interview",
    offsets: ["10 min", "At start"],
    ...update,
  };
}
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;" + migrations.join("\n"));
  db.exec(
    "INSERT INTO profile VALUES('p',0,0,'Owner','INR','Light','[]',0); INSERT INTO accounts VALUES('a',0,0,'p','Cash','Cash','INR',500,0);",
  );
  jest.clearAllMocks();
  useSheet.getState().show(null);
});
afterEach(() => db.close());
test("monthly anchoring survives leap February and inclusive all-day spans", () => {
  const d = draft({
    start: "2028-01-31",
    end: "2028-02-01",
    starts: "",
    ends: "",
    repeat: "Monthly",
  });
  expect(occurrences(d, "2028-02-01", "2028-04-01").map((o) => o.day)).toEqual([
    "2028-01-31",
    "2028-02-29",
    "2028-03-31",
  ]);
  saveEvent(sql, d);
  expect(agenda(sql, "2028-02-01", "2028-02-01")[0]?.time).toBe("");
});
test("weekdays and overnight time blocks respect half-open boundaries", () => {
  const d = draft({
    start: "2026-12-18",
    starts: "23:00",
    ends: "01:00",
    repeat: "Weekdays",
    category: "Time block",
  });
  saveEvent(sql, d);
  expect(conflicts(sql, draft({ starts: "00:15" }))).toEqual(["Interview"]);
  expect(conflicts(sql, draft({ starts: "01:00" }))).toEqual([]);
  expect(occurrences(d, day, "2026-12-21")).toHaveLength(2);
  expect(agenda(sql, day, day)[0]?.time).toBe("Until 01:00");
});
test("invalid dates, missing time blocks, reversed intervals and stale changes fail", () => {
  for (const d of [
    draft({ start: "2026-02-29" }),
    draft({ starts: "11:00" }),
    draft({ ends: "24:00" }),
    draft({ category: "Time block", starts: "", ends: "" }),
  ])
    expect(() => validate(d)).toThrow();
  saveEvent(sql, draft());
  const prior = events(sql, day)[0]!;
  saveEvent(sql, draft({ title: "New name" }), prior);
  expect(() => saveEvent(sql, draft(), prior)).toThrow();
  expect(() => removeEvent(sql, prior)).toThrow();
  expect(events(sql, day)[0]?.title).toBe("New name");
});
test("calendar projects task and bill dates without mutating their records", () => {
  saveTask(sql, "p", { ...blank(day), title: "Read" }, day);
  createPlan(sql, {
    kind: "Bill",
    name: "Power",
    category: "",
    amount: "3",
    due: day,
    account: "a",
    automatic: false,
    cycle: "Monthly",
    reminder: true,
  });
  saveEvent(sql, draft({ description: "Room four" }));
  const rows = agenda(sql, day, "2027-01-22");
  expect(rows.map((r) => r.kind).sort()).toEqual([
    "Event",
    "Payment",
    "Payment",
    "Task",
  ]);
  expect(agenda(sql, day, day, "FOUR")).toHaveLength(1);
  expect(agenda(sql, day, day, "' OR 1=1")).toHaveLength(0);
  expect(sql.getAllSync("SELECT * FROM ledger")).toHaveLength(0);
});
test("overnight quiet hours, local all-day alerts and optional daily digests", () => {
  const p = {
    ...prefs(sql),
    morning: "07:00",
    evening: "22:00",
    overdue: "11:00",
    quiet_start: "21:00",
    quiet_end: "07:00",
  };
  configure(sql, p);
  expect(quiet(new Date(day + "T22:00").getTime(), p)).toBe(
    new Date("2026-12-20T07:00").getTime(),
  );
  expect(quiet(now, p)).toBe(now);
  expect(() => configure(sql, { ...p, evening: "07:61" })).toThrow();
  saveEvent(sql, draft({ starts: "", ends: "" }));
  expect(
    calendarJobs(sql, now)
      .filter((x) => x.kind === "Event")
      .map((j) => j.fire),
  ).toEqual(["08:50", "09:00"].map((t) => new Date(day + "T" + t).getTime()));
  expect(calendarJobs(sql, now).some((j) => j.kind === "Overdue")).toBe(false);
  saveTask(sql, "p", { ...blank("2026-12-18"), title: "Read" }, day);
  expect(calendarJobs(sql, now).some((j) => j.kind === "Overdue")).toBe(true);
});
test("notification channels register private actions", async () => {
  await channels();
  expect(N.setNotificationChannelAsync).toHaveBeenCalledTimes(3);
  expect(N.setNotificationCategoryAsync).toHaveBeenCalledWith(
    "dayos_Payment",
    expect.arrayContaining([expect.objectContaining({ identifier: "pay" })]),
  );
});
function scheduled() {
  jest
    .mocked(N.getAllScheduledNotificationsAsync)
    .mockResolvedValueOnce(
      jest
        .mocked(N.scheduleNotificationAsync)
        .mock.calls.map((c) => c[0]) as Awaited<
        ReturnType<typeof N.getAllScheduledNotificationsAsync>
      >,
    );
}
test("reconcile repairs missing alarms and cancels deleted events without disclosing event text", async () => {
  saveEvent(sql, draft());
  const jobs = calendarJobs(sql, now);
  await reconcile(sql, "calendar", jobs, true, now);
  expect(
    JSON.stringify(jest.mocked(N.scheduleNotificationAsync).mock.calls),
  ).not.toContain("Interview");
  scheduled();
  await reconcile(sql, "calendar", jobs, true, now);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  await reconcile(sql, "calendar", jobs, true, now);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(4);
  scheduled();
  removeEvent(sql, events(sql, day)[0]!);
  await reconcile(sql, "calendar", [], true, now);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
  expect(lookup(sql, jobs[0]!.id)?.state).toBe("Cancelled");
});
test("failed scheduling remains pending and retryable, denial clears scheduled jobs", async () => {
  saveEvent(sql, draft({ offsets: ["At start"] }));
  const jobs = calendarJobs(sql, now);
  jest
    .mocked(N.scheduleNotificationAsync)
    .mockRejectedValueOnce(new Error("offline"));
  await expect(reconcile(sql, "calendar", jobs, true, now)).rejects.toThrow();
  expect(lookup(sql, jobs[0]!.id)?.state).toBe("Pending");
  await reconcile(sql, "calendar", jobs, true, now);
  scheduled();
  await reconcile(sql, "calendar", [], false, now);
  expect(lookup(sql, jobs[0]!.id)?.state).toBe("Cancelled");
});
test("snooze survives refresh but not event revision, deep links use stored IDs", async () => {
  const id = saveEvent(sql, draft({ offsets: ["At start"] }));
  const jobs = calendarJobs(sql, now),
    key = jobs[0]!.id;
  await reconcile(sql, "calendar", jobs, true, now);
  respond(sql, key, "open");
  expect(useSheet.getState()).toMatchObject({ mode: "Event", target: id });
  respond(sql, key, "snooze");
  await reconcile(sql, "calendar", [], true, Date.now());
  expect(lookup(sql, key)).toMatchObject({ snoozed: 1, state: "Scheduled" });
  saveEvent(sql, draft({ starts: "08:30" }), events(sql, day)[0]!);
  await reconcile(sql, "calendar", [], true, Date.now());
  expect(lookup(sql, key)?.state).toBe("Cancelled");
});
test("dismissal suppresses repeat scheduling and task actions require review", async () => {
  const id = saveTask(
    sql,
    "p",
    { ...blank("2090-01-01"), title: "Read", remind: "10:00" },
    day,
  );
  await syncTaskReminders(sql);
  const key = jest.mocked(N.scheduleNotificationAsync).mock.calls[0]![0]
    .identifier!;
  respond(sql, key, "complete");
  expect(useSheet.getState().mode).toBe("Notice");
  expect(task(sql, id).done).toBe(0);
  respond(sql, key, "dismiss");
  await syncTaskReminders(sql);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
});
test("payment tap never posts to the ledger without review", async () => {
  createPlan(sql, {
    kind: "Bill",
    name: "Power",
    category: "",
    amount: "3",
    due: "2090-01-01",
    account: "a",
    automatic: false,
    cycle: "Once",
    reminder: true,
  });
  await syncReminders(sql, day);
  respond(
    sql,
    jest.mocked(N.scheduleNotificationAsync).mock.calls[0]![0].identifier!,
    "pay",
  );
  expect(useSheet.getState().mode).toBe("Notice");
  expect(sql.getAllSync("SELECT * FROM ledger")).toHaveLength(0);
});
test("quiet hours preserve a deferred alert through the original deadline", async () => {
  configure(sql, { ...prefs(sql), quiet_start: "08:30", quiet_end: "10:00" });
  saveEvent(sql, draft({ offsets: ["At start"] }));
  const jobs = calendarJobs(sql, now),
    id = jobs[0]!.id;
  await reconcile(sql, "calendar", jobs, true, now);
  expect(lookup(sql, id)?.fire).toBe(new Date(day + "T10:00").getTime());
  const later = new Date(day + "T09:30").getTime();
  scheduled();
  await reconcile(sql, "calendar", calendarJobs(sql, later), true, later);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(N.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  scheduled();
  removeEvent(sql, events(sql, day)[0]!);
  await reconcile(sql, "calendar", [], true, later);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(id);
});
test("date-only reminders keep the local morning across a daylight-saving weekend", () => {
  saveEvent(
    sql,
    draft({
      start: "2027-03-13",
      end: "2027-03-13",
      repeat: "Daily",
      offsets: ["At start"],
      starts: "",
      ends: "",
    }),
  );
  const jobs = calendarJobs(sql, new Date("2027-03-13T00:01").getTime());
  expect(jobs.slice(0, 3).map((j) => new Date(j.fire).getHours())).toEqual([
    9, 9, 9,
  ]);
  expect(jobs).toHaveLength(64);
});
test("read, unread and clearing activity never cancel live reminders", async () => {
  saveEvent(sql, draft());
  const jobs = calendarJobs(sql, now);
  await reconcile(sql, "calendar", jobs, true, now);
  expect(unread(sql)).toBe(2);
  markRead(sql);
  expect(unread(sql)).toBe(0);
  const id = sql.getFirstSync<{ id: number }>(
    "SELECT id FROM notification_history LIMIT 1",
  )!.id;
  markRead(sql, id, false);
  expect(unread(sql)).toBe(1);
  removeHistory(sql, id);
  expect(unread(sql)).toBe(0);
  removeHistory(sql);
  expect(sql.getAllSync("SELECT * FROM history_reads")).toHaveLength(0);
  expect(lookup(sql, jobs[0]!.id)?.state).toBe("Scheduled");
  expect(N.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
});
test("private notification content and category choices persist", async () => {
  saveLocal(sql, { ...local(sql), privateAlerts: true, muted: ["finance"] });
  expect(enabled(sql, "finance")).toBe(false);
  expect(enabled(sql, "calendar")).toBe(true);
  saveEvent(sql, draft());
  await reconcile(sql, "calendar", calendarJobs(sql, now), true, now);
  expect(
    jest.mocked(N.scheduleNotificationAsync).mock.calls[0]?.[0].content.body,
  ).toBe("Open the app to review a reminder.");
  saveLocal(sql, { ...local(sql), alerts: false });
  expect(enabled(sql, "task")).toBe(false);
});
test("new event defaults respect lead times, midnight and past alert edits", () => {
  const d = fresh("2026-12-19", "30 min");
  const now = new Date(d.start + "T15:02").getTime();
  expect(() => checkEventReminders(d, undefined, now)).toThrow(/passed/);
  expect(() => checkEventReminders(d, d, now)).not.toThrow();
  const next = suggestSlot(d, now);
  expect(next).toMatchObject({ starts: "16:00", ends: "17:00" });
  expect(eventFire(next.start, next.starts, "30 min")).toBeGreaterThan(now);
  expect(suggestSlot(d, new Date(d.start + "T22:30").getTime())).toMatchObject({
    start: d.start,
    end: "2026-12-20",
    ends: "00:15",
  });
  expect(() =>
    checkEventReminders({ ...d, repeat: "Daily" }, undefined, now),
  ).not.toThrow();
});
test("quiet hours merge offsets per occurrence, preserve separate events and survive reconciliation", async () => {
  configure(sql, { ...prefs(sql), quiet_start: "22:00", quiet_end: "07:00" });
  for (const title of ["One", "Two"])
    saveEvent(sql, draft({ title, starts: "22:30", ends: "23:00" }));
  const jobs = calendarJobs(sql, now);
  expect(jobs.filter((j) => j.kind === "Event")).toHaveLength(4);
  await reconcile(sql, "calendar", jobs, true, now);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  scheduled();
  const later = new Date(day + "T22:25").getTime();
  await reconcile(sql, "calendar", calendarJobs(sql, later), true, later);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  expect(N.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
});
test("Agenda suggests one fitting open task by priority and respects overlapping events and midnight", () => {
  const pick = (time = now) => nextAction(sql, schedule(sql, day), time);
  saveTask(
    sql,
    "p",
    { ...blank(day), title: "No estimate", priority: "Urgent" },
    day,
  );
  expect(pick()).toBeNull();
  saveTask(sql, "p", { ...blank(day), title: "Short", minutes: "10" }, day);
  saveTask(
    sql,
    "p",
    { ...blank(day), title: "Priority", minutes: "20", priority: "High" },
    day,
  );
  saveTask(
    sql,
    "p",
    { ...blank(day), title: "Long", minutes: "21", priority: "Urgent" },
    day,
  );
  saveTask(
    sql,
    "p",
    {
      ...blank(day),
      title: "Cancelled",
      status: "Cancelled",
      minutes: "5",
      priority: "Urgent",
    },
    day,
  );
  saveEvent(sql, draft({ starts: "08:20", ends: "09:00", offsets: [] }));
  saveEvent(sql, draft({ starts: "08:45", ends: "09:30", offsets: [] }));
  expect(pick()).toMatchObject({ title: "Priority", available: 20 });
  expect(pick(now + 60000)?.title).toBe("Short");
  expect(pick(now + 20 * 60000)).toBeNull();
  expect(pick(now + 60 * 60000)).toBeNull();
  expect(pick(now + 90 * 60000)).toMatchObject({
    title: "Long",
    available: 60,
  });
  expect(pick(new Date(day + "T23:56").getTime())).toBeNull();
});
test("dismissing a merged quiet-hours alert suppresses its duplicate on refresh", async () => {
  configure(sql, { ...prefs(sql), quiet_start: "22:00", quiet_end: "07:00" });
  saveEvent(sql, draft({ starts: "22:30", ends: "23:00" }));
  const jobs = calendarJobs(sql, now);
  await reconcile(sql, "calendar", jobs, true, now);
  respond(sql, jobs[0]!.id, "dismiss");
  scheduled();
  await reconcile(sql, "calendar", jobs, true, now);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(jobs[0]!.id);
});

test("one minute alarm crosses midnight, schedules sound and rejects elapsed times", async () => {
  const alarm = alarmDraft(draft({ starts: "23:59" }));
  expect(alarm).toMatchObject({
    starts: "23:59",
    end: "2026-12-20",
    ends: "00:00",
    offsets: ["At start"],
  });
  expect(() =>
    checkEventReminders(alarm, undefined, new Date(day + "T23:59").getTime()),
  ).toThrow();
  expect(() => alarmDraft(draft({ starts: "24:04" }))).toThrow();
  saveEvent(sql, alarm);
  const jobs = calendarJobs(sql, now);
  expect(jobs).toHaveLength(1);
  await reconcile(sql, "calendar", jobs, true, now);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      content: expect.objectContaining({
        sound: "default",
        categoryIdentifier: "dayos_Event",
      }),
      trigger: expect.objectContaining({ channelId: "calendar" }),
    }),
  );
});
test("Today puts urgent tasks before lower priorities", () => {
  for (const priority of ["Low", "High", "Urgent", "Normal"] as const)
    saveTask(sql, "p", { ...blank(day), title: priority, priority }, day);
  expect(checklist(sql, day).rows.map((t) => t.priority)).toEqual([
    "Urgent",
    "High",
    "Normal",
    "Low",
  ]);
});
