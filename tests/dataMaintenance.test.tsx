import type { SQLiteDatabase as DB } from "expo-sqlite";
import { Alert } from "react-native";
import * as N from "expo-notifications";
import { fireEvent, render, screen, act } from "@testing-library/react-native";
import { migrations } from "../src/core/migrations";
import {
  addSampleData,
  clearWorkspace,
  hasWorkspaceData,
  recordTables,
} from "../src/core/dataMaintenance";
import { clearRecords } from "../src/core/clearRecords";
import { withReminderQueue } from "../src/core/reminderQueue";
import { local, saveLocal } from "../src/core/local";
import { report } from "../src/core/ledger";
import { goals, plans, unallocated, catchUp } from "../src/core/planning";
import { monthlyActivity } from "../src/core/spending";
import { projects, tasks, complete } from "../src/core/tasks";
import { agenda } from "../src/core/calendar";
import { habitDay } from "../src/core/habits";
import { history as focusHistory, active } from "../src/core/focus";
import { listWork } from "../src/core/work";
import { search } from "../src/core/search";
import { Session, useSheet } from "../src/core/session";
import {
  ClearDataSettings,
  SampleDataSettings,
} from "../src/features/WorkspaceData";
import { verify } from "../src/core/device";

jest.mock("expo-crypto", () => ({
  randomUUID: () => process.getBuiltinModule("node:crypto").randomUUID(),
}));
jest.mock("expo-notifications", () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  dismissAllNotificationsAsync: jest.fn(async () => {}),
  clearLastNotificationResponseAsync: jest.fn(async () => {}),
}));
jest.mock("../src/core/device", () => ({ verify: jest.fn(async () => true) }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
let db: InstanceType<typeof DatabaseSync>, sql: DB;
const now = new Date("2026-12-18T19:00:00").getTime(),
  today = "2026-12-18";
const count = (table: string) =>
  db.prepare("SELECT count(*) n FROM " + table).get()!.n;
const dump = (tables: readonly string[]) =>
  tables.map((t) => db.prepare("SELECT * FROM " + t + " ORDER BY rowid").all());
const retained = [
  "profile",
  "appearance",
  "device_policy",
  "backup_history",
  "local_avatar",
  "journal_settings",
  "reminder_settings",
  "productivity_settings",
];
function seed() {
  addSampleData(sql, now);
}
function value() {
  return {
    c: { sql },
    p: { id: "owner", name: "Owner" },
    refresh: jest.fn(),
    restored: jest.fn(),
  } as unknown as NonNullable<React.ContextType<typeof Session>>;
}
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;" + migrations.join("\n"));
  db.exec(`INSERT INTO profile VALUES('owner',1,1,'Owner','INR','Dark','["Planner","Finance","Notes"]',1);
    INSERT INTO backup_history VALUES('backup',1,'Backup',1024);
    INSERT INTO local_avatar VALUES('owner','test-avatar');
    UPDATE device_policy SET pin_id='pin',timeout=5;
    UPDATE appearance SET accent='Sky';
    UPDATE reminder_settings SET quiet_start='22:00',quiet_end='07:00';`);
  sql = {
    runSync: (q: string, ...args: (string | number | null)[]) =>
      db.prepare(q).run(...args),
    execSync: (q: string) => db.exec(q),
    getAllSync: (q: string, ...args: (string | number | null)[]) =>
      db.prepare(q).all(...args),
    getFirstSync: (q: string, ...args: (string | number | null)[]) =>
      db.prepare(q).get(...args),
    withTransactionSync(fn: () => void) {
      db.exec("BEGIN");
      try {
        fn();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  } as unknown as DB;
  saveLocal(sql, {
    ...local(sql),
    email: "owner@example.com",
    writeEnabled: true,
    priority: "High",
  });
  useSheet.getState().show(null);
  jest.clearAllMocks();
});
afterEach(() => {
  db.close();
  jest.restoreAllMocks();
});

test("record clear list covers every current persistent table except intentionally retained settings/profile/backups", () => {
  const tables = migrations.flatMap((m) =>
    Array.from(m.matchAll(/CREATE TABLE (\w+)\(/g), (r) => r[1]!),
  );
  expect([...recordTables, ...retained, "local_preferences"].sort()).toEqual(
    tables.sort(),
  );
});
test("sample data drives actual queries in every module; no automatic payment or reminders", () => {
  expect(hasWorkspaceData(sql)).toBe(false);
  seed();
  expect(hasWorkspaceData(sql)).toBe(true);
  expect(count("accounts")).toBe(4);
  expect(Number(count("ledger"))).toBeGreaterThan(35);
  expect(report(sql, today.slice(0, 7)).income).toBeGreaterThan(0n);
  expect(report(sql, today.slice(0, 7)).spent).toBeGreaterThan(0n);
  expect(report(sql, today.slice(0, 7)).budgets).toHaveLength(3);
  expect(monthlyActivity(sql, today.slice(0, 7), today, "Monday").hasData).toBe(
    true,
  );
  const g = goals(sql, today);
  expect(g).toHaveLength(3);
  expect(g.every((item) => item.total > 0 && item.total < item.target)).toBe(
    true,
  );
  expect(unallocated(sql, g[0]!.account)).toBeGreaterThan(0n);
  expect(plans(sql)).toHaveLength(5);
  expect(catchUp(sql, today)).toBe(0);
  expect(count("payments")).toBe(1);
  expect(projects(sql)).toHaveLength(4);
  for (const view of [
    "Today",
    "Upcoming",
    "Overdue",
    "Inbox",
    "Completed",
  ] as const)
    expect(tasks(sql, today, { view }).length).toBeGreaterThan(0);
  expect(agenda(sql, today, today).length).toBeGreaterThan(0);
  expect(habitDay(sql, today)).toHaveLength(4);
  expect(focusHistory(sql)).toHaveLength(7);
  expect(active(sql)).toBeFalsy();
  for (const area of ["Freelance", "Application", "Learning"] as const)
    expect(listWork(sql, area)).toHaveLength(1);
  expect(search(sql, "generics").length).toBeGreaterThan(0);
  expect(count("journal_entries")).toBe(4);
  expect(count("notification_jobs")).toBe(0);
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  const openTask = tasks(sql, today, { view: "Today" }).find((t) => !t.done)!;
  complete(sql, [openTask.id], true, today);
  expect(
    tasks(sql, today, { view: "Completed" }).some((t) => t.id === openTask.id),
  ).toBe(true);
});
test("does not overwrite real data or load duplicate data", () => {
  db.exec(
    "INSERT INTO entries VALUES('real',1,1,'owner','Note','Real data','2026-12-18',0)",
  );
  const before = dump(recordTables);
  expect(() => seed()).toThrow("empty workspace");
  expect(dump(recordTables)).toEqual(before);
  clearWorkspace(sql);
  seed();
  const sample = dump(recordTables);
  expect(() => seed()).toThrow("empty workspace");
  expect(dump(recordTables)).toEqual(sample);
});
test("transaction rollback prevents partial sample insertion", () => {
  db.exec(
    "CREATE TRIGGER sample_failure BEFORE INSERT ON habits BEGIN SELECT RAISE(ABORT,'test failure'); END",
  );
  expect(() => seed()).toThrow("test failure");
  expect(hasWorkspaceData(sql)).toBe(false);
  expect(count("entries")).toBe(0);
  expect(count("ledger")).toBe(0);
});
test("clears records, attachments and FTS while preserving security, preferences and backups, then reloads", () => {
  seed();
  const id = db.prepare("SELECT id FROM accounts LIMIT 1").get()!.id as string;
  saveLocal(sql, { ...local(sql), account: id, walletColors: { [id]: 2 } });
  db.exec(`INSERT INTO notification_jobs(id,scope,kind,record,day,fire,state,revision) VALUES('job','task','Task','old','2026-12-18',0,'Scheduled','');
    INSERT INTO notification_history VALUES(1,'job','Scheduled',1);
    INSERT INTO history_reads VALUES(1);
    INSERT INTO recent_searches VALUES('sample',1);
    UPDATE journal_settings SET locked=1;`);
  const old = dump(retained);
  clearWorkspace(sql);
  for (const table of recordTables) expect(count(table)).toBe(0);
  expect(dump(retained)).toEqual(old);
  expect(local(sql)).toMatchObject({
    email: "owner@example.com",
    writeEnabled: true,
    priority: "High",
    account: "",
  });
  expect(local(sql).walletColors).toBeUndefined();
  expect(
    db
      .prepare(
        "SELECT rowid FROM entry_search WHERE entry_search MATCH 'sample'",
      )
      .all(),
  ).toEqual([]);
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  seed();
  expect(count("accounts")).toBe(4);
});
test("a failing delete rolls back even earlier child-table deletion", () => {
  seed();
  const old = dump(recordTables);
  db.exec(
    "CREATE TRIGGER clear_failure BEFORE DELETE ON accounts BEGIN SELECT RAISE(ABORT,'test failure'); END",
  );
  expect(() => clearWorkspace(sql)).toThrow("test failure");
  expect(dump(recordTables)).toEqual(old);
});
test("native cancellation failure or leaving the screen does not clear records", async () => {
  seed();
  jest
    .mocked(N.cancelAllScheduledNotificationsAsync)
    .mockRejectedValueOnce(Error("native failure"));
  await expect(clearRecords(sql, () => true)).rejects.toThrow("native failure");
  expect(hasWorkspaceData(sql)).toBe(true);
  let checks = 0;
  await expect(clearRecords(sql, () => ++checks === 1)).resolves.toBe(false);
  expect(hasWorkspaceData(sql)).toBe(true);
});
test("clear waits for in-flight notification writes and cancels queued and delivered notifications", async () => {
  seed();
  let release!: () => void;
  const block = new Promise<void>((resolve) => {
    release = resolve;
  });
  const inflight = withReminderQueue(async () => {
    await block;
    db.exec(
      "INSERT INTO notification_jobs(id,scope,kind,record,day,fire,state,revision) VALUES('job','task','Task','old','2026-12-18',0,'Scheduled','')",
    );
  });
  const clearing = clearRecords(sql, () => true);
  expect(N.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  release();
  await inflight;
  await expect(clearing).resolves.toBe(true);
  expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
  expect(N.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
  expect(N.clearLastNotificationResponseAsync).toHaveBeenCalledTimes(1);
  expect(count("notification_jobs")).toBe(0);
  expect(hasWorkspaceData(sql)).toBe(false);
});
test("clear UI requires explicit typed confirmation and verifies a protected journal", async () => {
  seed();
  db.exec("UPDATE journal_settings SET locked=1");
  const session = value();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await render(
    <Session.Provider value={session}>
      <ClearDataSettings />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByLabelText("Clear data"));
  expect(screen.getByLabelText("Permanently clear records")).toBeDisabled();
  await fireEvent.changeText(
    screen.getByLabelText("Type CLEAR to confirm"),
    "CLEAR",
  );
  jest.mocked(verify).mockResolvedValueOnce(false);
  await fireEvent.press(screen.getByLabelText("Permanently clear records"));
  expect(hasWorkspaceData(sql)).toBe(true);
  expect(N.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  await act(async () => {
    await fireEvent.press(screen.getByLabelText("Permanently clear records"));
  });
  expect(hasWorkspaceData(sql)).toBe(false);
  expect(session.restored).toHaveBeenCalledWith(session.p);
});
test("sample UI asks before writing, never seeds a nonempty workspace", async () => {
  const session = value();
  const dialog = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const tree = await render(
    <Session.Provider value={session}>
      <SampleDataSettings />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByLabelText("Add sample data"));
  expect(hasWorkspaceData(sql)).toBe(false);
  const button = dialog.mock.calls[0]?.[2]?.find(
    (b) => b.text === "Add sample data",
  );
  await act(async () => {
    button?.onPress?.();
  });
  expect(hasWorkspaceData(sql)).toBe(true);
  await tree.rerender(
    <Session.Provider value={{ ...session }}>
      <SampleDataSettings />
    </Session.Provider>,
  );
  expect(screen.getByLabelText("Add sample data")).toBeDisabled();
});
