import type { SQLiteDatabase } from "expo-sqlite";
import { migrations } from "../src/core/migrations";
import {
  attach,
  blank,
  changeStatus,
  complete,
  duplicate,
  following,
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
