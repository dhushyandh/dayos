import type { SQLiteDatabase } from "expo-sqlite";
import { migrations } from "../src/core/migrations";
import {
  attach,
  blank,
  changeStatus,
  complete,
  duplicate,
  following,
  nextOccurrence,
  reschedule,
  movePlannedTasks,
  savePlannedTask,
  suggestedReminder,
  reviewCounts,
  overdueCount,
  projectDraft,
  projects,
  readDraft,
  reminderJobs,
  reorder,
  saveProject,
  saveTask,
  setStep,
  task,
  tasks,
  Draft,
  ProjectDraft,
} from "../src/core/tasks";
import { syncTaskReminders } from "../src/core/taskReminders";
import * as N from "expo-notifications";
jest.mock("expo-notifications", () => ({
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
const day = "2026-12-18";
const project: ProjectDraft = {
  name: "Studio",
  description: "",
  status: "Active",
  priority: "High",
  kind: "Freelance",
  colour: "Sage",
  icon: "Folder",
  deadline: "2026-12-31",
  notes: ["note"],
  transactions: ["tx"],
};
const draft: Draft = {
  ...blank(day),
  title: "Prepare slides",
  labels: "design, Study, DESIGN",
  notes: ["note"],
  steps: [{ id: "", title: "Outline", done: false }],
};
function add(partial: Partial<Draft> = {}) {
  return saveTask(sql, "p", { ...draft, ...partial }, day);
}
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;" + migrations.slice(0, 3).join("\n"));
  db.exec(`INSERT INTO profile VALUES('p',0,0,'Owner','INR','Light','[]',0);
 INSERT INTO accounts VALUES('a',0,0,'p','Cash','Cash','INR',500,0);
 INSERT INTO ledger VALUES('tx',0,0,'Expense',25,'a',NULL,NULL,'Cash','2026-12-15','10:00','Print','');
 INSERT INTO entries VALUES('note',0,1,'p','Note','Notebook','2026-12-16',0);
 INSERT INTO entries VALUES('old',0,3,'p','Task','Legacy','2026-12-17',1);`);
  db.exec(
    "BEGIN;" + migrations.slice(3).join("\n") + "PRAGMA user_version=9;COMMIT;",
  );
});
afterEach(() => db.close());
test("v3 upgrade preserves task identity, history, note and FTS, and existing finances", () => {
  expect(task(sql, "old")).toMatchObject({
    title: "Legacy",
    done: 1,
    completed: 3,
    due: "2026-12-17",
  });
  expect(() => task(sql, "note")).toThrow();
  expect(
    db
      .prepare(
        "SELECT body FROM entry_search WHERE entry_search MATCH 'Notebook'",
      )
      .get()?.body,
  ).toBe("Notebook");
  expect(db.prepare("SELECT delta FROM postings").get()?.delta).toBe(-25);
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
});
test("project progress counts live tasks and completion, with note and financial references", () => {
  const p = saveProject(sql, project);
  const one = add({ project: p }),
    two = add({ project: p }),
    three = add({ project: p });
  complete(sql, [one], true, day);
  changeStatus(sql, [three], "Cancelled");
  const result = projects(sql)[0]!;
  expect(result).toMatchObject({ total: 2, finished: 1 });
  expect(projectDraft(sql, result)).toMatchObject({
    notes: ["note"],
    transactions: ["tx"],
  });
  expect(
    tasks(sql, day, { view: "Today", project: p }).map((t) => t.id),
  ).toEqual([two, one]);
  expect(() => saveProject(sql, { ...project, name: "Other" })).toThrow();
  expect(projects(sql)).toHaveLength(1);
});
test("view boundaries and combined filters", () => {
  add({ due: "2026-12-17" });
  add({ due: "2026-12-19" });
  add({ priority: "Urgent" });
  add({ ...blank(""), title: "Inbox" });
  for (const view of [
    "Today",
    "Upcoming",
    "Overdue",
    "Inbox",
    "Completed",
  ] as const)
    expect(tasks(sql, day, { view })).toHaveLength(1);
  expect(
    tasks(sql, day, {
      view: "Today",
      priority: "Urgent",
      label: "study",
      search: "OUTLINE",
    }),
  ).toHaveLength(1);
  expect(tasks(sql, day, { view: "All", search: "' OR 1=1" })).toHaveLength(0);
});
test("subtasks and labels persist across edits; FTS removes old title", () => {
  const id = add();
  const before = readDraft(sql, task(sql, id));
  setStep(sql, id, before.steps[0]!.id, true);
  const current = task(sql, id);
  expect(current.checked).toBe(1);
  expect(current.labels.split(", ")).toHaveLength(2);
  saveTask(
    sql,
    "p",
    { ...readDraft(sql, current), title: "Submit report" },
    day,
    id,
  );
  expect(task(sql, id).checked).toBe(1);
  expect(
    db
      .prepare(
        "SELECT count(*) n FROM entry_search WHERE entry_search MATCH 'slides'",
      )
      .get()?.n,
  ).toBe(0);
  expect(
    db
      .prepare(
        "SELECT count(*) n FROM entry_search WHERE entry_search MATCH 'report'",
      )
      .get()?.n,
  ).toBe(1);
});
test("repeated completion creates one anchored successor; undo removes only pristine successor", () => {
  const id = add({
    due: "2027-01-31",
    start: "2027-01-30",
    repeat: "Monthly",
    status: "In progress",
    remind: "10:15",
  });
  const step = readDraft(sql, task(sql, id)).steps[0]!;
  setStep(sql, id, step.id, true);
  complete(sql, [id, id], true, day);
  complete(sql, [id], true, day);
  let next = tasks(sql, day, { view: "Upcoming" });
  expect(next).toHaveLength(1);
  expect(next[0]).toMatchObject({
    due: "2027-02-28",
    start: "2027-02-27",
    checked: 0,
    remind: "10:15",
    predecessor: id,
  });
  complete(sql, [id], false, day);
  expect(task(sql, id)).toMatchObject({
    checked: 1,
    status: "In progress",
    done: 0,
  });
  expect(tasks(sql, day, { view: "Upcoming" })).toHaveLength(1);
  complete(sql, [id], true, day);
  next = tasks(sql, day, { view: "Upcoming" });
  complete(sql, [next[0]!.id], true, day);
  expect(tasks(sql, day, { view: "Upcoming" })[0]?.due).toBe("2027-03-31");
  expect(() => complete(sql, [id], false, day)).toThrow();
});
test("weekday, daily, weekly and leap day recurrence", () => {
  expect(following(day, "Weekdays", day)).toBe("2026-12-21");
  expect(following(day, "Daily", day)).toBe("2026-12-19");
  expect(following(day, "Weekly", day)).toBe("2026-12-25");
  expect(following("2028-02-29", "Yearly", "2028-02-29")).toBe("2029-02-28");
});
test("bulk writes rollback and modified successor cannot be erased by undo", () => {
  const a = add(),
    b = add({ repeat: "Daily" });
  expect(() => complete(sql, [a, "missing"], true, day)).toThrow();
  expect(task(sql, a).done).toBe(0);
  complete(sql, [a, b], true, day);
  const next = tasks(sql, day, { view: "Upcoming" })[0]!;
  attach(sql, next.id, "file.txt", "text/plain", "my file");
  expect(() => complete(sql, [a, b], false, day)).toThrow();
  expect(task(sql, a).done).toBe(1);
  expect(db.prepare("SELECT content FROM task_files").get()?.content).toBe(
    "my file",
  );
});
test("reordering, duplication and independent checklist state", () => {
  const a = add(),
    b = duplicate(sql, a, day);
  reorder(sql, a, b);
  expect(
    tasks(sql, day, { view: "Today", manual: true }).map((t) => t.id),
  ).toEqual([b, a]);
  setStep(sql, b, readDraft(sql, task(sql, b)).steps[0]!.id, true);
  expect(task(sql, a).checked).toBe(0);
  changeStatus(sql, [a, b], "Cancelled");
  expect(tasks(sql, day, { view: "Cancelled" })).toHaveLength(2);
  changeStatus(sql, [a, b], "To do");
  expect(tasks(sql, day, { view: "Today" })).toHaveLength(2);
});
test("bad inputs rollback without corrupting entries", () => {
  for (const invalid of [
    { due: "2026-02-29" },
    { start: "2026-12-20" },
    { minutes: "0.5" },
    { remind: "27:15" },
    { notes: ["old"] },
    { project: "missing" },
    { title: "  " },
  ])
    expect(() => add(invalid)).toThrow();
  expect(tasks(sql, day, { view: "All" })).toHaveLength(1);
});
test("notification sync only cancels its own stale jobs and excludes finished tasks", async () => {
  const id = add({ due: "2090-01-01", remind: "10:30" });
  const job = reminderJobs(sql, Date.now())[0]!;
  await syncTaskReminders(sql);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(job.identifier).toContain(id);
  complete(sql, [id], true, day);
  expect(reminderJobs(sql, Date.now())).toHaveLength(0);
  jest
    .mocked(N.getAllScheduledNotificationsAsync)
    .mockResolvedValueOnce([
      { identifier: job.identifier },
      { identifier: "dayos-finance-1" },
    ] as Awaited<ReturnType<typeof N.getAllScheduledNotificationsAsync>>);
  await syncTaskReminders(sql);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    job.identifier,
  );
});
test.each([
  ["Daily", "2023-01-01", "2026-12-19"],
  ["Weekdays", "2026-01-01", "2026-12-21"],
  ["Weekly", "2026-12-01", "2026-12-22"],
  ["Monthly", "2024-01-31", "2026-12-31"],
  ["Yearly", "2024-02-29", "2027-02-28"],
] as const)(
  "late %s completion retains one future occurrence",
  (repeat, due, expected) => {
    const id = add({ repeat, due, remind: "11:00" });
    complete(sql, [id], true, day);
    expect(task(sql, id)).toMatchObject({ due, done: 1 });
    expect(overdueCount(sql, day)).toBe(0);
    const future = tasks(sql, day, { view: "Upcoming" });
    expect(future).toHaveLength(1);
    expect(future[0]).toMatchObject({
      predecessor: id,
      due: expected,
      anchor: due,
      remind: "11:00",
    });
    expect(readDraft(sql, future[0]!).notes).toEqual(["note"]);
    complete(sql, [id], false, day);
    expect(overdueCount(sql, day)).toBe(1);
    expect(tasks(sql, day, { view: "Upcoming" })).toHaveLength(0);
  },
);
test("finishing the last supported occurrence cannot block completion", () => {
  const id = add({ repeat: "Daily", due: "2199-12-31" });
  complete(sql, [id], true, "2199-12-31");
  expect(task(sql, id).done).toBe(1);
  expect(nextOccurrence({ due: day, repeat: "Never", anchor: day }, day)).toBe(
    "",
  );
});
test("batch moves are atomic and preserve steps, reminders and project links", () => {
  const projectId = saveProject(sql, project);
  const id = add({
    due: "2027-01-05",
    start: "2027-01-03",
    repeat: "Weekly",
    remind: "08:30",
    project: projectId,
  });
  const inbox = add({ due: "", status: "Inbox" });
  const step = readDraft(sql, task(sql, id)).steps[0]!.id;
  setStep(sql, id, step, true);
  expect(() => reschedule(sql, [id, "old"], day)).toThrow();
  expect(task(sql, id).due).toBe("2027-01-05");
  expect(() => reschedule(sql, [id], "2026-02-29")).toThrow();
  reschedule(sql, [id, inbox], day);
  expect(task(sql, id)).toMatchObject({
    due: day,
    start: day,
    anchor: day,
    checked: 1,
    project: projectId,
    remind: "08:30",
  });
  expect(task(sql, inbox)).toMatchObject({ status: "To do", due: day });
  expect(db.prepare("SELECT day FROM entries WHERE id=?").get(id)?.day).toBe(
    day,
  );
  complete(sql, [id], true, day);
  const child = tasks(sql, day, { view: "Upcoming" })[0]!;
  reschedule(sql, [child.id], "2027-01-15");
  expect(() => complete(sql, [id], false, day)).toThrow();
});
test("review includes day seven, uses priority as tie breaker and respects manual order", () => {
  const due = "2026-12-25",
    a = add({ due, priority: "Low" }),
    b = add({ due, priority: "Urgent" });
  add({ due: "2026-12-26" });
  for (const manual of [false, true])
    expect(
      tasks(sql, day, { view: "Upcoming", through: due, manual }).map(
        (t) => t.id,
      ),
    ).toEqual(manual ? [a, b] : [b, a]);
});
test("rescheduling invalidates the old native alert and restores the new job after failure", async () => {
  jest.clearAllMocks();
  const id = add({ due: "2091-03-10", remind: "14:00" });
  await syncTaskReminders(sql);
  const old = reminderJobs(sql, Date.now())[0]!.identifier;
  reschedule(sql, [id], "2091-03-11");
  jest
    .mocked(N.getAllScheduledNotificationsAsync)
    .mockResolvedValueOnce([{ identifier: old }] as Awaited<
      ReturnType<typeof N.getAllScheduledNotificationsAsync>
    >);
  jest
    .mocked(N.scheduleNotificationAsync)
    .mockRejectedValueOnce(new Error("unavailable"));
  await expect(syncTaskReminders(sql)).rejects.toThrow();
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(old);
  await syncTaskReminders(sql);
  expect(
    db
      .prepare("SELECT day FROM notification_jobs WHERE state='Scheduled'")
      .all(),
  ).toEqual([{ day: "2091-03-11" }]);
});
test("a failed alert does not block later jobs in the same reconciliation", async () => {
  jest.clearAllMocks();
  add({ due: "2090-02-01", remind: "10:00" });
  add({ due: "2090-02-02", remind: "09:00" });
  jest
    .mocked(N.scheduleNotificationAsync)
    .mockRejectedValueOnce(new Error("busy"));
  await expect(syncTaskReminders(sql)).rejects.toThrow();
  expect(
    db.prepare("SELECT state FROM notification_jobs ORDER BY fire").all(),
  ).toEqual([{ state: "Pending" }, { state: "Scheduled" }]);
});
test("only 40 future reminders cross the local midnight boundary in chronological order", () => {
  const at = new Date(day + "T23:56").getTime();
  for (let i = 0; i < 50; i++)
    add({ due: "2026-12-19", remind: "10:" + String(i).padStart(2, "0") });
  add({ remind: "23:56" });
  add({ remind: "23:59" });
  const jobs = reminderJobs(sql, at);
  expect(jobs).toHaveLength(40);
  expect(jobs[0]?.remind).toBe("23:59");
  expect(jobs[39]?.remind).toBe("10:38");
});
test("a saved reminder is future-facing, while old alerts don't block editing", () => {
  const now = new Date(day + "T15:02").getTime();
  expect(suggestedReminder(day, now)).toBe("15:20");
  expect(suggestedReminder("2026-12-19", now)).toBe("09:00");
  expect(suggestedReminder(day, new Date(day + "T23:58").getTime())).toBe("");
  const d = { ...draft, due: day, remind: "09:00" };
  expect(() => savePlannedTask(sql, "p", d, undefined, now)).toThrow(/future/);
  const id = savePlannedTask(
    sql,
    "p",
    { ...d, remind: "15:20" },
    undefined,
    now,
  );
  expect(reminderJobs(sql, now)).toMatchObject([{ id, remind: "15:20" }]);
  const later = now + 3600000;
  savePlannedTask(
    sql,
    "p",
    { ...d, remind: "15:20", title: "Revised" },
    id,
    later,
  );
  expect(() => savePlannedTask(sql, "p", d, id, later)).toThrow(/future/);
  expect(task(sql, id).title).toBe("Revised");
});
test("overdue recovery is atomic across midnight and review counts reflect the move", () => {
  const now = new Date(day + "T15:02").getTime();
  const id = add({ due: "2026-12-14", remind: "09:00", repeat: "Weekly" });
  const other = add({ due: "", status: "In progress" });
  add({ due: "2026-12-25" });
  add({ due: "2026-12-26" });
  add({ due: day, status: "Cancelled" });
  expect(reviewCounts(sql, day)).toEqual({
    late: 1,
    inbox: 1,
    today: 0,
    next: 1,
  });
  expect(tasks(sql, day, { view: "Inbox" }).map((x) => x.id)).toEqual([other]);
  expect(() =>
    movePlannedTasks(sql, [other, id], day, new Date(day + "T23:59").getTime()),
  ).toThrow();
  expect(task(sql, other).due).toBe("");
  expect(() => movePlannedTasks(sql, [other], "2026-12-17", now)).toThrow();
  expect(movePlannedTasks(sql, [other, id], day, now)).toBe("15:20");
  expect(task(sql, id)).toMatchObject({
    due: day,
    remind: "09:00",
    repeat: "Weekly",
  });
  expect(reviewCounts(sql, day)).toEqual({
    late: 0,
    inbox: 0,
    today: 2,
    next: 1,
  });
});
test("catch-up rings once and leaves the next weekly reminder at its normal time", async () => {
  const now = new Date(day + "T15:02").getTime();
  const clock = jest.spyOn(Date, "now").mockReturnValue(now);
  try {
    const id = add({ due: "2026-12-14", remind: "09:00", repeat: "Weekly" });
    movePlannedTasks(sql, [id], day, now);
    await syncTaskReminders(sql);
    expect(
      sql.getFirstSync(
        "SELECT fire,state FROM notification_jobs WHERE record=?",
        id,
      ),
    ).toMatchObject({
      fire: new Date(day + "T15:20").getTime(),
      state: "Scheduled",
    });
    complete(sql, [id], true, day);
    await syncTaskReminders(sql);
    expect(
      sql.getFirstSync(
        "SELECT state FROM notification_jobs WHERE record=?",
        id,
      ),
    ).toMatchObject({ state: "Cancelled" });
    expect(reminderJobs(sql, now)).toMatchObject([
      { due: "2026-12-25", remind: "09:00" },
    ]);
  } finally {
    clock.mockRestore();
  }
});
test("wrap up includes only open work due through today", () => {
  const ids = [add({ due: "2026-12-14" }), add({ due: day })];
  add({ due: "" });
  add({ due: "2026-12-20" });
  add({ due: day, status: "Cancelled" });
  complete(sql, [add({ due: day })], true, day);
  expect(tasks(sql, day, { view: "Wrap up" }).map((t) => t.id)).toEqual(ids);
  movePlannedTasks(sql, ids, "2026-12-19", new Date(day + "T20:00").getTime());
  expect(tasks(sql, day, { view: "Wrap up" })).toEqual([]);
});
