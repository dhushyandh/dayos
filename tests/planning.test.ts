import type { SQLiteDatabase } from "expo-sqlite";
import * as N from "expo-notifications";
import { migrations } from "../src/core/migrations";
import {
  analytics,
  windows,
  saveWindow,
  rollover,
  crossings,
  switchAlert,
} from "../src/core/insights";
import { reminderQueue, syncReminders } from "../src/core/financeReminders";
import {
  saveBudget,
  report,
  saveTransaction,
  balances,
  remove,
  archive,
} from "../src/core/ledger";
import {
  createGoal,
  unallocated,
  changeGoal,
  deleteGoal,
  goals,
  contribute,
  createPlan,
  plans,
  state,
  pay,
  undo,
  payments,
  costs,
  nextDue,
  catchUp,
  PlanInput,
} from "../src/core/planning";
jest.mock("expo-crypto", () => ({
  randomUUID: () => process.getBuiltinModule("node:crypto").randomUUID(),
}));
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => "notice"),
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
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;" + migrations[0]);
  db.exec(`INSERT INTO profile VALUES('p',0,0,'Alex','INR','Dark','[]',0);
 INSERT INTO accounts VALUES('a',0,0,'p','Main','Bank','INR',121),('b',0,0,'p','Pocket','Cash','INR',0);
 INSERT INTO entries VALUES('n',0,0,'p','Note','coffee','2026-12-15',0);`);
  db.exec(
    "BEGIN;" + migrations.slice(1).join("\n") + "PRAGMA user_version=9; COMMIT",
  );
});
afterEach(() => db.close());
const today = "2026-12-16",
  month = "2026-12";
const input: PlanInput = {
  kind: "Subscription",
  amount: "10.25",
  due: "2026-12-31",
  cycle: "Monthly",
  category: "",
  account: "a",
  automatic: false,
  reminder: true,
  name: "Hosting",
};
const goal = {
  account: "a",
  target: "1.20",
  due: "2027-01-31",
  notes: "",
  priority: "High",
  icon: "Study",
  colour: "Sage",
  reminder: true,
  name: "Exam",
};
const expense = (amount: string, day = today) =>
  saveTransaction(sql, {
    account: "a",
    kind: "Expense",
    destination: "",
    amount,
    method: "UPI",
    category: "",
    description: "",
    tags: "",
    time: "09:00",
    day,
  });
test("savings are earmarks with bounded withdrawals, no double-counting or over-allocation", () => {
  const id = createGoal(sql, goal, today);
  expect(contribute(sql, id, "0.60", false, today)).toBe(false);
  expect(goals(sql, "2026-12-18")[0]).toMatchObject({
    percent: 50n,
    suggested: 30n,
    estimate: "2026-12-20",
  });
  const second = createGoal(sql, { ...goal, name: "Backup" }, today);
  expect(() => contribute(sql, second, "0.62", false, today)).toThrow();
  expect(() => contribute(sql, id, "0.61", true, today)).toThrow();
  expect(contribute(sql, id, "0.60", false, today)).toBe(true);
  expect(() => contribute(sql, id, "0.01", false, today)).toThrow();
  contribute(sql, id, "0.20", true, today);
  expect(balances(sql).size).toBe(0);
  expect(report(sql, month).spent).toBe(0n);
});
test("month end, leap year and year boundaries keep the original anchor", () => {
  expect(nextDue("2027-01-31", "Monthly", "2026-12-31")).toBe("2027-02-28");
  expect(nextDue("2027-02-28", "Monthly", "2026-12-31")).toBe("2027-03-31");
  expect(nextDue("2024-02-29", "Yearly", "2024-02-29")).toBe("2025-02-28");
  expect(nextDue("2027-11-30", "Quarterly", "2027-11-30")).toBe("2028-02-29");
  expect(nextDue("2026-12-31", "Weekly", "2026-12-31")).toBe("2027-01-07");
});
test("missed dates post only once with a unique payment for each period", () => {
  const id = createPlan(sql, { ...input, automatic: true });
  const stale = plans(sql)[0]!;
  expect(catchUp(sql, "2027-03-31")).toBe(4);
  expect(catchUp(sql, "2027-03-31")).toBe(0);
  expect(() => pay(sql, stale, today)).toThrow();
  expect(payments(sql, id)).toHaveLength(4);
  expect(report(sql, "2027-02").spent).toBe(1025n);
  expect(balances(sql).get("a")).toBe(-4100n);
  expect(costs(plans(sql))).toEqual({ annual: 12300n, monthly: 1025n });
  const last = payments(sql, id)[0]!;
  expect(() => remove(sql, "ledger", last.ledger_id)).toThrow();
  undo(sql, id, last.id);
  expect(catchUp(sql, "2027-03-31")).toBe(0);
  expect(plans(sql)[0]).toMatchObject({ state: "Paused", due: "2027-03-31" });
});
test("failed payment insert rolls back ledger movement and due date", () => {
  createPlan(sql, input);
  db.exec(
    "CREATE TRIGGER reject BEFORE INSERT ON payments BEGIN SELECT RAISE(ABORT,'forced failure'); END",
  );
  expect(() => pay(sql, plans(sql)[0]!, today)).toThrow();
  expect(balances(sql).size).toBe(0);
  expect(plans(sql)[0]?.due).toBe(input.due);
});
test("paused, archived and cancelled plans do not auto-record", () => {
  const id = createPlan(sql, { ...input, automatic: true });
  state(sql, id, "Paused");
  expect(catchUp(sql, "2027-03-15")).toBe(0);
  state(sql, id, "Active", "2027-03-15");
  expect(plans(sql)[0]?.due).toBe("2027-03-31");
  archive(sql, "a", true);
  expect(catchUp(sql, "2027-04-01")).toBe(0);
  archive(sql, "a", false);
  state(sql, id, "Cancelled");
  expect(catchUp(sql, "2027-04-01")).toBe(0);
  expect(costs(plans(sql)).annual).toBe(0n);
});
test.each(["Borrowed", "Lent"] as const)(
  "%s debt supports partial settlement without inflating spending",
  (kind) => {
    const id = createPlan(sql, { ...input, kind });
    const initial = plans(sql)[0]!;
    pay(sql, initial, today, "2");
    expect(() => pay(sql, initial, today, "2")).toThrow();
    expect(() => pay(sql, plans(sql)[0]!, today, "9")).toThrow();
    pay(sql, plans(sql)[0]!, today);
    expect(plans(sql)[0]).toMatchObject({ paid: 1025, state: "Settled" });
    expect(balances(sql).get("a")).toBe(kind === "Lent" ? 1025n : -1025n);
    expect(report(sql, month).net).toBe(0n);
    undo(sql, id, payments(sql, id)[0]!.id);
    expect(plans(sql)[0]).toMatchObject({ paid: 200, state: "Active" });
  },
);
test("overlapping budget windows, monthly history, rollover and insights", () => {
  saveBudget(sql, month, "", "100");
  saveWindow(sql, "2026-12-14", "2026-12-20", "", "60");
  saveWindow(sql, today, "2027-01-05", "", "30");
  expense("10", "2026-12-13");
  expense("20");
  expense("15", "2027-01-03");
  const b = windows(sql, month, today);
  expect(b.map((x) => x.used)).toEqual([3000n, 2000n, 3500n]);
  expect(b[1]?.daysLeft).toBe(5);
  rollover(sql, b[0]!.id, month);
  expect(report(sql, "2027-01").budgets[0]?.amount).toBe(17000);
  expect(() => rollover(sql, b[0]!.id, month)).toThrow();
  expect(analytics(sql, month, today)).toMatchObject({
    average: 187n,
    spent: 3000n,
    rate: null,
  });
  expect(analytics(sql, month, today).points[15]!.height).toBe(80);
});
test("budget alerts claim once under concurrent reconciliation and retry after failure", async () => {
  jest.clearAllMocks();
  saveBudget(sql, month, "", "100");
  const id = report(sql, month).budgets[0]!.id;
  switchAlert(sql, id, 0);
  switchAlert(sql, id, 1);
  expense("85");
  expect(crossings(sql, today)).toHaveLength(2);
  jest
    .mocked(N.scheduleNotificationAsync)
    .mockRejectedValueOnce(Error("denied"));
  await expect(syncReminders(sql, today)).rejects.toThrow();
  expect(crossings(sql, today)).toHaveLength(2);
  await Promise.all([syncReminders(sql, today), syncReminders(sql, today)]);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(3);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      content: expect.objectContaining({
        sound: "default",
        categoryIdentifier: "dayos_Budget",
      }),
    }),
  );
  expect(crossings(sql, today)).toHaveLength(0);
});
test("reminders omit completed goals and paused bills", () => {
  const id = createPlan(sql, input);
  const g = createGoal(sql, goal, today);
  const now = Date.parse("2026-12-16T12:00:00Z");
  expect(reminderQueue(sql, today, now)).toHaveLength(5);
  contribute(sql, g, "1.20", false, today);
  state(sql, id, "Paused");
  expect(reminderQueue(sql, today, now)).toHaveLength(0);
});
test("existing budget survives v2 upgrade and monthly edits retain notification choices", () => {
  const prior = new DatabaseSync(":memory:");
  try {
    prior.exec(
      migrations[0]! +
        migrations[1]! +
        "INSERT INTO budgets VALUES('old','2026-12',NULL,300,1,1);",
    );
    prior.exec("BEGIN;" + migrations[2] + "COMMIT;");
    expect(
      prior
        .prepare("SELECT amount,alerts,starts FROM budgets WHERE id='old'")
        .get(),
    ).toEqual({ amount: 300, alerts: 0, starts: null });
  } finally {
    prior.close();
  }
  saveBudget(sql, month, "", "20");
  const id = report(sql, month).budgets[0]!.id;
  switchAlert(sql, id, 2);
  saveBudget(sql, month, "", "10");
  expect(windows(sql, month, today)[0]).toMatchObject({
    id,
    alerts: 4,
    amount: 1000,
  });
});
test("reminder reconciliation retains unrelated requests and removes obsolete jobs", async () => {
  jest.clearAllMocks();
  const due = String(new Date().getFullYear() + 1) + "-12-01";
  const id = createPlan(sql, { ...input, due, cycle: "Once" });
  await syncReminders(sql, today);
  const job = jest.mocked(N.scheduleNotificationAsync).mock.calls[0]![0];
  expect(job.content.body).not.toContain(input.name);
  expect(job.identifier).toContain(id);
  const existing = [job, { identifier: "dayos-other" }] as Awaited<
    ReturnType<typeof N.getAllScheduledNotificationsAsync>
  >;
  jest
    .mocked(N.getAllScheduledNotificationsAsync)
    .mockResolvedValueOnce(existing)
    .mockResolvedValueOnce(existing);
  await syncReminders(sql, today);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  state(sql, id, "Cancelled");
  await syncReminders(sql, today);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    job.identifier,
  );
});
test("editing preserves allocations and deletion releases them without changing ledger balances", () => {
  const id = createGoal(sql, goal, today);
  contribute(sql, id, "0.75", false, today);
  const original = goals(sql, today)[0]!;
  expect(() => changeGoal(sql, original, { ...goal, target: "0.50" })).toThrow(
    /lower/,
  );
  expect(() => changeGoal(sql, original, { ...goal, account: "b" })).toThrow(
    /account/,
  );
  changeGoal(sql, original, {
    ...goal,
    name: "New title",
    target: "1.21",
    reminder: false,
  });
  expect(() => deleteGoal(sql, original)).toThrow(/changed/);
  const current = goals(sql, today)[0]!;
  expect(current).toMatchObject({
    name: "New title",
    total: 75,
    target: 121,
    reminder: 0,
  });
  deleteGoal(sql, current);
  expect(goals(sql, today)).toEqual([]);
  expect(unallocated(sql, "a")).toBe(121n);
  expect(sql.getAllSync("SELECT * FROM ledger")).toEqual([]);
});
test("a fresh allocation invalidates a pending goal deletion", () => {
  const id = createGoal(sql, goal, today),
    g = goals(sql, today)[0]!;
  contribute(sql, id, "0.05", false, today);
  expect(() => deleteGoal(sql, g)).toThrow(/Savings changed/);
  expect(goals(sql, today)[0]?.total).toBe(5);
});
