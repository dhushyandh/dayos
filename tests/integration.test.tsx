import { Settings } from "../src/features/Settings";
import { getDocumentAsync } from "expo-document-picker";
import { Alerts } from "../src/features/calendar/Alerts";
import {
  photoSizeError,
  photoLimit,
  photoURI,
  validPhoto,
} from "../src/core/photo";
import { AppState } from "react-native";
import { UnlockScreen } from "../src/features/UnlockScreen";
import { AppLockSettings } from "../src/features/AppLockSettings";
import { authenticate } from "../src/core/device";
import { EventForm } from "../src/features/calendar/Calendar";
import { Tile } from "../src/features/Dashboard";
import { Agenda } from "../src/features/tasks/Agenda";
import { GoalCard } from "../src/features/finance/Plans";
import { blankHabit, saveHabit, timeline } from "../src/core/habits";
import { Dock, tabs } from "../src/shared/Dock";
import { SpendingCalendar } from "../src/features/finance/Activity";
import { Theme } from "../src/shared/ui";
import { monthlyActivity } from "../src/core/spending";
import { TransactionForm } from "../src/features/finance/TransactionForm";
import {
  reminders,
  checklist,
  schedule,
  homeWidgets,
  alertHistory,
} from "../src/core/dashboard";
import {
  local,
  saveLocal,
  savePersonal,
  usage,
  summary,
  avatar,
  markRead,
} from "../src/core/local";
import { appointment, profit } from "../src/core/work";
import { balances, saveTransaction } from "../src/core/ledger";
import { fresh, saveEvent } from "../src/core/calendar";
import { calendarJobs } from "../src/core/notices";
import { complete, blank, saveTask } from "../src/core/tasks";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import sodium from "react-native-libsodium";
import { migrations } from "../src/core/migrations";
import {
  backup,
  stage,
  csv,
  jsonExport,
  snapshotText,
} from "../src/core/portable";
import { seal, unseal } from "../src/core/vault";
import {
  policy,
  changePin,
  verifyPin,
  setLockDelay,
  backgroundPolicy,
  lockDelay,
  shouldLock,
  requiresUnlock,
} from "../src/core/access";
import {
  appearance,
  customize,
  clockText,
  weekStart,
  visible,
  backupDue,
} from "../src/core/appearance";
import { useSheet, Session, localDay } from "../src/core/session";
import { Personalize, Savings } from "../src/features/Personalize";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { search } from "../src/core/search";
import { goals } from "../src/core/planning";
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
}));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-application", () => ({}));
jest.mock("expo-updates", () => ({}));
jest.mock("expo-file-system", () => ({
  Paths: { cache: { uri: "file:///cache/" } },
  File: class {
    uri: string;
    size = 10485761;
    exists = true;
    constructor(uri: string) {
      this.uri = uri;
    }
    delete() {
      this.exists = false;
    }
  },
}));
jest.mock("expo-notifications", () => ({}));
jest.mock("../src/core/device", () => ({
  verify: jest.fn(),
  authenticate: jest.fn(),
  reminders: jest.fn(),
  notificationAccess: async () => "granted",
  subscribeAccess: () => () => {},
}));
jest.mock("react-native-libsodium", () =>
  jest.requireActual("libsodium-wrappers-sumo"),
);
jest.mock("expo-crypto", () => ({
  randomUUID: () => process.getBuiltinModule("node:crypto").randomUUID(),
}));
jest.mock("expo-secure-store", () => {
  const map = new Map();
  return {
    getItem: (k: string) => map.get(k),
    setItem: (k: string, v: string) => map.set(k, v),
    deleteItemAsync: async (k: string) => map.delete(k),
  };
});
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
function connection(path = ":memory:") {
  const db = new DatabaseSync(path);
  return {
    execSync: (q: string) => db.exec(q),
    closeSync: () => db.close(),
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
  } as unknown as DB;
}
let sql: DB, tmp: DB, file: string;
const pass = "correct archive passphrase";
beforeAll(async () => {
  await sodium.ready;
});
beforeEach(() => {
  sql = connection();
  tmp = connection();
  sql.execSync("PRAGMA foreign_keys=ON;" + migrations.join("\n"));
  sql.execSync(`INSERT INTO profile VALUES('p',1,1,'Owner','INR','Light','["Planner"]',1);
INSERT INTO entries VALUES('n',1,2,'p','Note','Café sketches','2026-12-15',0);
INSERT INTO entries VALUES('t',1,2,'p','Task','Call studio','2026-12-15',0);
INSERT INTO projects VALUES('pr','Studio','','Freelance','','Normal','Clay','Folder','Active',1,2);
INSERT INTO task_notes VALUES('t','n');
INSERT INTO project_notes VALUES('pr','n');
INSERT INTO accounts VALUES('a',0,0,'p','Studio bank','Bank','INR',5000,0);
INSERT INTO ledger VALUES('l',0,0,'Expense',350,'a',NULL,NULL,'Cash','2026-12-15','12:00','=DANGER,"x"','');
INSERT INTO clients VALUES('client','private-client','','','','','Active',1);
INSERT INTO freelance_projects VALUES('pr','client',3500,'2026-12-15','');
INSERT INTO project_ledger VALUES('pr','l');
INSERT INTO journal_entries VALUES('j','2026-12-15','Good','','','','private-reflection',3,3);
INSERT INTO note_files VALUES('f','n','note.txt','text/plain','attachment text',1);
INSERT INTO work_files VALUES('w','pr','contract.pdf','application/pdf','JVBERg==',1);
INSERT INTO goals VALUES('g','Laptop','a',2000,'2099-01-01','Normal','','Book','Clay',0,'2026-01-01',1,1);
UPDATE appearance SET accent='Sky';`);
  useSheet.getState().show(null);
});
afterEach(() => {
  sql.closeSync();
  tmp.closeSync();
});
test("encrypted snapshot round trips Unicode, attachments, search, history and links with local lock preserved", () => {
  file = backup(sql, pass);
  expect(file).not.toContain("private-client");
  expect(unseal(file, pass)).not.toContain("device_policy");
  const checked = stage(file, pass, tmp);
  const before = snapshotText(sql);
  sql.execSync(
    "UPDATE entries SET body='edited' WHERE id='n';UPDATE appearance SET accent='Clay'",
  );
  expect(() => checked.apply(sql)).toThrow();
  expect(() => checked.apply(sql, { file, pass })).toThrow();
  checked.apply(sql, { file: backup(sql, pass), pass });
  expect(snapshotText(sql)).toBe(before);
  expect(sql.getFirstSync("SELECT lock FROM profile")).toEqual({ lock: 1 });
  expect(search(sql, "sketch", "Note")[0]?.id).toBe("n");
  expect(appearance(sql).accent).toBe("Sky");
  expect(sql.getFirstSync("SELECT count(*) n FROM work_history")).toEqual({
    n: 1,
  });
});
test("new device import excludes app credentials and rebuilds FTS", () => {
  const verified = stage(backup(sql, pass), pass, tmp);
  const dest = connection();
  try {
    dest.execSync("PRAGMA foreign_keys=ON;" + migrations.join("\n"));
    verified.apply(dest);
    expect(dest.getFirstSync("SELECT lock FROM profile")).toEqual({ lock: 0 });
    expect(
      dest.getFirstSync(
        "SELECT rowid FROM entry_search WHERE entry_search MATCH 'studio'",
      ),
    ).toBeTruthy();
    expect(policy(dest).pin_id).toBe("");
  } finally {
    dest.closeSync();
  }
});
test("authentication rejects changed, truncated, incompatible and wrong-password archives", () => {
  const token = seal("secret", pass);
  expect(seal("secret", pass)).not.toEqual(token);
  expect(() => unseal(token, pass + "x")).toThrow();
  expect(() => unseal(token.slice(0, -5), pass)).toThrow();
  expect(() => unseal(token.replace("DayOS.1", "DayOS.2"), pass)).toThrow();
  expect(() => unseal(token.slice(0, -8) + "ABCDEFGH", pass)).toThrow();
  expect(() => seal("x", "short")).toThrow();
});
test("interrupted insert rolls back deletes and trigger changes", () => {
  const safe = backup(sql, pass),
    checked = stage(safe, pass, tmp),
    text = snapshotText(sql),
    run = sql.runSync;
  sql.runSync = ((q, ...args) => {
    if (q.includes("INSERT INTO note_files")) throw Error("disk full");
    return run(q, ...(args as (string | number | null)[]));
  }) as DB["runSync"];
  expect(() => checked.apply(sql, { file: safe, pass })).toThrow("disk full");
  expect(snapshotText(sql)).toBe(text);
  sql.execSync("UPDATE entries SET body='replacement' WHERE id='n'");
  expect(
    sql.getFirstSync(
      "SELECT rowid FROM entry_search WHERE entry_search MATCH 'replacement'",
    ),
  ).toBeTruthy();
});
test("malformed authenticated preferences cannot replace data", () => {
  const text = snapshotText(sql),
    d = JSON.parse(text);
  d.records.appearance[0].widgets = '["Unknown"]';
  expect(() => stage(seal(JSON.stringify(d), pass), pass, tmp)).toThrow();
  expect(snapshotText(sql)).toBe(text);
});
test("foreign key damage is rejected in isolation", () => {
  const d = JSON.parse(snapshotText(sql));
  d.records.project_notes[0].note = "missing";
  expect(() => stage(seal(JSON.stringify(d), pass), pass, tmp)).toThrow();
});
test("PIN lock throttles guesses and recovers after the delay", () => {
  changePin(sql, "", "783924");
  expect(snapshotText(sql)).not.toContain("783924");
  for (let i = 0; i < 5; i++) expect(verifyPin(sql, "222222", 100)).toBe(false);
  expect(verifyPin(sql, "783924", 1000)).toBe(false);
  expect(verifyPin(sql, "783924", 31000)).toBe(true);
  expect(policy(sql).attempts).toBe(0);
  expect(shouldLock({ ...policy(sql), timeout: 1 }, false, 59000)).toBe(false);
  expect(shouldLock({ ...policy(sql), timeout: 1 }, false, 60000)).toBe(true);
  expect(shouldLock(policy(sql), false, -1)).toBe(true);
  changePin(sql, "783924", "");
  expect(policy(sql).pin_id).toBe("");
});
test("exports preserve decimals and escape spreadsheet formulas and quotes", () => {
  expect(csv(sql)).toContain(
    '"Studio bank","","",3.50,"INR","Cash","\'=DANGER,""x"""',
  );
  const json = jsonExport(sql);
  expect(json).toContain("private-client");
  for (const hidden of [
    "private-reflection",
    "attachment text",
    "JVBERg==",
    "device_policy",
  ])
    expect(json).not.toContain(hidden);
});
test("dashboard defaults, duplicate rejection, dates and time", () => {
  const d = appearance(sql);
  expect(visible(d, ["Planner"])).toContain("Tasks");
  expect(() => customize(sql, { ...d, widgets: ["Notes", "Notes"] })).toThrow();
  customize(sql, { ...d, widgets: ["Habits", "Agenda"] });
  expect(visible(appearance(sql), [])).toEqual(["Habits", "Agenda"]);
  expect(weekStart("2026-12-13", "Sunday")).toBe("2026-12-13");
  expect(clockText("00:01 – 12:30", "12-hour")).toBe("12:01 am – 12:30 pm");
  expect(backupDue(sql, Date.now())).toBe(true);
});
function value() {
  return {
    c: { sql },
    p: { modules: ["Planner"], currency: "INR", theme: "Light" },
    refresh: jest.fn(),
  } as unknown as NonNullable<React.ContextType<typeof Session>>;
}
test("widget move buttons persist order", async () => {
  await render(
    <Session.Provider value={value()}>
      <Personalize />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByLabelText("Move Agenda up"));
  expect(appearance(sql).widgets?.[0]).toBe("Agenda");
});
test("quick savings contribution uses the real allocation rules", async () => {
  const done = jest.fn();
  await render(
    <Session.Provider value={value()}>
      <Savings done={done} />
    </Session.Provider>,
  );
  await fireEvent.changeText(
    screen.getByLabelText("Contribution · INR"),
    "10.15",
  );
  await fireEvent.press(screen.getByText("Set aside"));
  expect(goals(sql, "2026-12-15")[0]?.total).toBe(1015);
  expect(done).toHaveBeenCalledTimes(1);
});
test("invalid schema and incompatible dates cannot be loaded", () => {
  const d = JSON.parse(snapshotText(sql));
  expect(() =>
    stage(seal(JSON.stringify({ ...d, schema: 10 }), pass), pass, tmp),
  ).toThrow();
  d.records.ledger[0].day = "2026-02-30";
  expect(() => stage(seal(JSON.stringify(d), pass), pass, tmp)).toThrow();
});
test("journal and PIN protection on the receiving device survive a replacement", () => {
  const checked = stage(backup(sql, pass), pass, tmp);
  sql.execSync(
    "UPDATE journal_settings SET locked=1; UPDATE device_policy SET pin_id='local-device' ",
  );
  checked.apply(sql, { file: backup(sql, pass), pass });
  expect(policy(sql).pin_id).toBe("local-device");
  expect(sql.getFirstSync("SELECT locked FROM journal_settings")).toEqual({
    locked: 1,
  });
});
test("empty onboarding database cannot be used as a replacement archive", () => {
  const empty = connection();
  try {
    empty.execSync(migrations.join("\n"));
    expect(() => stage(backup(empty, pass), pass, tmp)).toThrow();
  } finally {
    empty.closeSync();
  }
});
test("offline payment, transfer, task and reminder survive encrypted restore and disk reopen", () => {
  const day = "2026-12-15";
  sql.execSync(
    "INSERT INTO accounts VALUES('b',0,0,'p','Second bank','Bank','INR',0,0)",
  );
  const draft = {
    account: "a",
    amount: "10.05",
    description: "Advance",
    day,
    time: "10:00",
    category: "",
    destination: "",
    method: "UPI" as const,
    tags: "",
  };
  saveTransaction(sql, { ...draft, kind: "Income" }, undefined, "pr");
  saveTransaction(sql, {
    ...draft,
    kind: "Transfer",
    destination: "b",
    amount: "2.01",
  });
  complete(sql, ["t"], true, day);
  const event = saveEvent(sql, appointment(day, "pr", "Studio", "Follow-up"));
  const jobs = (db: DB) =>
    calendarJobs(db, new Date(day + "T08:00").getTime()).filter(
      (j) => j.record === event,
    );
  expect(jobs(sql)).toHaveLength(1);
  const checked = stage(backup(sql, pass), pass, tmp);
  const fs = process.getBuiltinModule("node:fs");
  const dir = fs.mkdtempSync(
    process.getBuiltinModule("node:os").tmpdir() + "/dayos-",
  );
  const path = dir + "/restored.db";
  try {
    const dest = connection(path);
    try {
      dest.execSync("PRAGMA foreign_keys=ON;" + migrations.join("\n"));
      checked.apply(dest);
    } finally {
      dest.closeSync();
    }
    const reopened = connection(path);
    try {
      expect(reopened.getAllSync("PRAGMA foreign_key_check")).toEqual([]);
      expect(
        reopened.getFirstSync("SELECT done FROM entries WHERE id='t'"),
      ).toEqual({ done: 1 });
      expect(search(reopened, "sketch", "Note")[0]?.id).toBe("n");
      expect(jobs(reopened)).toEqual(jobs(sql));
      expect(profit(reopened, "pr", day)).toMatchObject({
        received: 1005n,
        cost: 350n,
        realized: 655n,
        outstanding: 2495n,
      });
      expect(balances(reopened).get("a")).toBe(454n);
      expect(balances(reopened).get("b")).toBe(201n);
    } finally {
      reopened.closeSync();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test("personal details are atomic, device-only and absent from exports", () => {
  const info = {
    ...local(sql),
    email: "demo@example.org",
    phone: "+91 1234567890",
    occupation: "Engineer",
    bio: "Private description",
  };
  saveLocal(sql, {
    ...local(sql),
    start: "Notes",
    priority: "Urgent",
    account: "a",
    haptics: false,
  });
  savePersonal(sql, "p", "Owner updated", info, "");
  expect(local(sql)).toMatchObject({
    email: info.email,
    start: "Notes",
    haptics: false,
  });
  expect(() =>
    savePersonal(sql, "p", "Rejected", { ...info, email: "broken" }, ""),
  ).toThrow();
  expect(sql.getFirstSync("SELECT name FROM profile")).toEqual({
    name: "Owner updated",
  });
  expect(() =>
    savePersonal(sql, "p", "Bad image", info, "file:///photo"),
  ).toThrow();
  expect(avatar(sql)).toBe("");
  expect(summary(sql)).toMatchObject({ tasks: 0, notes: 1, payments: 1 });
  expect(usage(sql).database).toBeGreaterThan(0);
  expect(usage(sql).attachments).toBeGreaterThan(0);
  for (const s of [snapshotText(sql), jsonExport(sql), csv(sql)])
    expect(s).not.toContain(info.email);
});
test("a pre-upgrade schema 9 archive restores into a version 10 database", () => {
  const legacy = connection();
  try {
    legacy.execSync(migrations.slice(0, 9).join("\n"));
    legacy.execSync(
      `INSERT INTO profile VALUES('old',1,1,'Legacy','INR','Light','[]',0)`,
    );
    const checked = stage(backup(legacy, pass), pass, tmp);
    saveLocal(sql, { ...local(sql), bio: "Owner only" });
    checked.apply(sql, { file: backup(sql, pass), pass });
    expect(local(sql).bio).toBe("");
    expect(sql.getFirstSync("SELECT name FROM profile")).toEqual({
      name: "Legacy",
    });
  } finally {
    legacy.closeSync();
  }
});
test("snapshot pagination retains every row and refuses oversized attachments", () => {
  sql.execSync(
    `WITH RECURSIVE n(i) AS (VALUES(0) UNION ALL SELECT i+1 FROM n WHERE i<96) INSERT INTO entries SELECT 'page'||i,1,2,'p','Note','Page','2026-12-15',0 FROM n`,
  );
  expect(JSON.parse(snapshotText(sql)).records.entries).toHaveLength(99);
  sql.execSync("UPDATE note_files SET content=hex(zeroblob(4200000))");
  expect(() => snapshotText(sql)).toThrow(/8 MiB/);
  expect(jsonExport(sql)).not.toContain("note_files");
});
test("old preferences default to Daybreak and each local logo preserves other settings", async () => {
  sql.runSync(
    "INSERT INTO local_preferences VALUES(?,?)",
    "p",
    JSON.stringify({ haptics: false, priority: "High" }),
  );
  expect(local(sql).logo).toBe("Daybreak");
  await render(
    <Session.Provider value={value()}>
      <Personalize />
    </Session.Provider>,
  );
  for (const logo of [
    "Folio",
    "Bloom",
    "Stride",
    "Orbit",
    "Meridian",
    "Daybreak",
  ]) {
    await fireEvent.press(screen.getByLabelText(logo + " logo"));
    expect(local(sql)).toMatchObject({
      logo,
      priority: "High",
      haptics: false,
    });
  }
  expect(snapshotText(sql)).not.toContain("Daybreak");
});

test("Today keeps task progress separate from events and freelance deadlines", () => {
  const day = "2026-12-15";
  expect(visible(appearance(sql), ["Planner", "Finance"]).slice(0, 7)).toEqual([
    "Balances",
    "Agenda",
    "Tasks",
    "Savings",
    "Habits",
    "Focus",
    "Reminders",
  ]);
  sql.runSync("UPDATE projects SET deadline=? WHERE id='pr'", day);
  expect(schedule(sql, day).map((e) => e.title)).toEqual(["Studio"]);
  expect(checklist(sql, day).done).toBe(0);
  complete(sql, ["t"], true, day);
  expect(checklist(sql, day).done).toBe(1);
});
test("Today filters stale and dismissed reminders and resolves task titles", () => {
  for (const [fire, state] of [
    [1, "Scheduled"],
    [3, "Dismissed"],
    [5, "Scheduled"],
    [4, "Pending"],
  ] as const)
    sql.runSync(
      "INSERT INTO notification_jobs(id,scope,kind,record,day,fire,state,revision) VALUES(?,'task','Task','t','2026-12-15',?,?,'')",
      String(fire),
      fire,
      state,
    );
  expect(reminders(sql, 2)).toEqual([
    { id: "4", title: "Call studio", fire: 4 },
    { id: "5", title: "Call studio", fire: 5 },
  ]);
});
test("expense category and payment pages retain the amount and save the selected category", async () => {
  const session = value(),
    done = jest.fn();
  sql.execSync(
    "INSERT INTO categories(id,name,created,updated) VALUES('books','Books',1,1)",
  );
  session.wallets = sql.getAllSync("SELECT * FROM accounts");
  useSheet.getState().show("Expense");
  await render(
    <Session.Provider value={session}>
      <TransactionForm kind="Expense" duplicate={false} done={done} />
    </Session.Provider>,
  );
  const tap = (label: string) => fireEvent.press(screen.getByLabelText(label));
  await fireEvent.changeText(screen.getByLabelText("Amount · INR"), "12.50");
  await tap("Category");
  await tap("Books");
  await tap("Payment & date");
  await tap("Cash");
  await tap("Done");
  expect(screen.getByDisplayValue("12.50")).toBeTruthy();
  await tap("Save expense");
  expect(done).toHaveBeenCalledTimes(1);
  expect(
    sql.getFirstSync(
      "SELECT amount,method,category FROM ledger WHERE category='books'",
    ),
  ).toMatchObject({ amount: 1250, method: "Cash", category: "books" });
});

test("cold start and resume honor biometrics independently of a PIN", () => {
  const empty = policy(sql);
  expect(requiresUnlock(empty, false)).toBe(false);
  expect(requiresUnlock(empty, true)).toBe(true);
  expect(shouldLock({ ...empty, timeout: 0 }, true, 0)).toBe(true);
  expect(shouldLock({ ...empty, timeout: 1 }, true, 59999)).toBe(false);
  expect(shouldLock({ ...empty, timeout: 1 }, true, 60000)).toBe(true);
  changePin(sql, "", "398412");
  expect(requiresUnlock(policy(sql), false)).toBe(true);
  expect(verifyPin(sql, "398412")).toBe(true);
});

test("daily purchases exclude income, retain refund days and compare equal periods", () => {
  sql.execSync(`INSERT INTO ledger VALUES('r',0,0,'Refund',350,'a',NULL,NULL,'Cash','2026-12-15','13:00','','');
 INSERT INTO ledger VALUES('i',0,0,'Income',200,'a',NULL,NULL,'Cash','2026-12-16','13:00','','');
 INSERT INTO ledger VALUES('prev',0,0,'Expense',100,'a',NULL,NULL,'Cash','2026-11-18','13:00','','');
 INSERT INTO ledger VALUES('later',0,0,'Expense',100,'a',NULL,NULL,'Cash','2026-11-19','13:00','','');
 INSERT INTO ledger VALUES('future',0,0,'Expense',700,'a',NULL,NULL,'Cash','2026-12-19','13:00','','');`);
  const d = monthlyActivity(sql, "2026-12", "2026-12-18", "Monday");
  expect(d.cells[14]).toMatchObject({
    slot: 15,
    gross: 350n,
    refund: 350n,
    intensity: 0.5,
  });
  expect(d).toMatchObject({
    free: 17,
    streak: 3,
    elapsed: 18,
    net: 0n,
    change: -100n,
  });
  sql.execSync("DELETE FROM ledger WHERE id='r'");
  expect(monthlyActivity(sql, "2026-12", "2026-12-18", "Sunday").change).toBe(
    250n,
  );
});
test("empty leap month, zero baseline, first weekday and local card colour", () => {
  const leap = monthlyActivity(sql, "2024-02", "2026-12-18", "Sunday");
  expect(leap.cells).toHaveLength(29);
  expect(leap.cells[0]).toMatchObject({ slot: 4, intensity: 0 });
  expect(leap.hasData).toBe(false);
  expect(leap.change).toBeNull();
  expect(monthlyActivity(sql, "2027-01", "2026-12-18", "Monday")).toMatchObject(
    { elapsed: 0, streak: 0, free: 0 },
  );
  saveLocal(sql, { ...local(sql), walletColors: { a: 3 } });
  expect(local(sql).walletColors).toEqual({ a: 3 });
  expect(() =>
    saveLocal(sql, { ...local(sql), walletColors: { a: 5 } }),
  ).toThrow();
});
test("calendar changes date, switches projection and hides daily data in privacy mode", async () => {
  const calendar = (hidden: boolean) => (
    <Session.Provider value={value()}>
      <Theme
        mode={hidden ? "Dark" : "Light"}
        settings={{
          ...appearance(sql),
          motion: "Reduced",
          balances: hidden ? "Hidden" : "Visible",
        }}
      >
        <SpendingCalendar month="2026-12" />
      </Theme>
    </Session.Provider>
  );
  jest.useFakeTimers({ now: new Date(2026, 11, 16, 12) });
  try {
    const view = await render(calendar(false));
    expect(screen.getByText("No purchases")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Previous day"));
    expect(screen.getByText("₹3.50")).toBeTruthy();
    await fireEvent.press(screen.getByText("2D"));
    expect(screen.getByText("₹3.50")).toBeTruthy();
    await view.rerender(calendar(true));
    expect(screen.queryByText("₹3.50")).toBeNull();
    expect(screen.queryByLabelText("Previous day")).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});
test("daily totals preserve integer minor units above JS safe integer range", () => {
  sql.execSync(`WITH RECURSIVE numbers(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM numbers WHERE n<100)
  INSERT INTO ledger SELECT 'big-'||n,0,0,'Expense',99999999999999,'a',NULL,NULL,'Cash','2026-12-15','12:00','','' FROM numbers`);
  expect(monthlyActivity(sql, "2026-12", "2026-12-31", "Monday").net).toBe(
    99999999999999n * 100n + 350n,
  );
});
test("dock respects prevented presses, routes by key and keeps quick capture accessible", async () => {
  const emit = jest.fn(() => ({ defaultPrevented: false })),
    navigateToTab = jest.fn();
  const props = {
    emitter: { emit },
    navigateToTab,
    insets: { left: 0, right: 0, bottom: 32, top: 0 },
    state: {
      index: 0,
      routes: tabs.map(([name]) => ({ name, key: name + "-route" })),
    },
  } as unknown as React.ComponentProps<typeof Dock>;
  await render(
    <Theme
      mode="Dark"
      settings={{ ...appearance(sql), motion: "Reduced", haptics: false }}
    >
      <Dock {...props} />
    </Theme>,
  );
  for (const [, title] of tabs)
    expect(screen.getByLabelText(title)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Today"));
  emit.mockReturnValueOnce({ defaultPrevented: true });
  await fireEvent.press(screen.getByLabelText("Finance"));
  expect(navigateToTab).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText("Planner"));
  expect(navigateToTab).toHaveBeenCalledWith("planner-route");
  await fireEvent.press(screen.getByLabelText("Quick add"));
  expect(useSheet.getState().mode).toBe("Choose");
});

test("writing consent starts off and stays local to the installation", () => {
  const before = snapshotText(sql);
  expect(local(sql)).toMatchObject({
    writeEnabled: false,
    writeLanguage: "English",
    writeTone: "Natural",
  });
  saveLocal(sql, {
    ...local(sql),
    writeEnabled: true,
    writeLanguage: "Tamil",
    writeTone: "Friendly",
  });
  expect(local(sql)).toMatchObject({
    writeEnabled: true,
    writeLanguage: "Tamil",
    writeTone: "Friendly",
  });
  expect(snapshotText(sql)).toBe(before);
});
test("agenda actions retain the selected day even when tasks already exist", async () => {
  const day = "2026-12-15";
  await render(
    <Session.Provider value={value()}>
      <Agenda day={day} today="2026-12-12" go={jest.fn()} select={jest.fn()} />
    </Session.Provider>,
  );
  for (const [label, mode] of [
    ["+ Event", "Event"],
    ["+ Task", "Task"],
    ["+ Habit", "Habit"],
    ["View All", "Today’s tasks"],
  ]) {
    await fireEvent.press(screen.getByText(label!));
    expect(useSheet.getState()).toMatchObject({ mode, initialDay: day });
  }
  expect(screen.queryByText("Reminders")).toBeNull();
});
test("task title inspects, checkbox completes, edit opens the same record", async () => {
  const day = "2026-12-15";
  await render(
    <Session.Provider value={value()}>
      <Tile name="Tasks" day={day} />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Call studio"));
  expect(useSheet.getState()).toMatchObject({
    mode: "Task details",
    target: "t",
  });
  expect(checklist(sql, day).done).toBe(0);
  await fireEvent.press(screen.getByLabelText("Edit Call studio"));
  expect(useSheet.getState()).toMatchObject({ mode: "Task", target: "t" });
  await fireEvent.press(screen.getByRole("checkbox", { name: "Call studio" }));
  expect(checklist(sql, day).done).toBe(1);
});
test("the featured goal opens its own allocation, and shortcuts only prefill", async () => {
  const day = "2026-12-15";
  const session = value();
  const view = await render(
    <Session.Provider value={session}>
      <Tile name="Savings" day={day} />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByLabelText("Manage savings for Laptop"));
  expect(useSheet.getState()).toMatchObject({
    mode: "Goal details",
    target: "g",
  });
  await view.rerender(
    <Session.Provider value={session}>
      <GoalCard open g={goals(sql, day)[0]!} />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Fill remaining"));
  expect(goals(sql, day)[0]?.total).toBe(0);
  await fireEvent.press(screen.getByText("Contribute"));
  expect(goals(sql, day)[0]?.total).toBe(2000);
});
test("habit name opens history without logging and the plus records one unit", async () => {
  const day = localDay(new Date()),
    id = saveHabit(sql, { ...blankHabit(day), name: "Water", target: 3 }, day);
  await render(
    <Session.Provider value={value()}>
      <Tile name="Habits" day={day} />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Water"));
  expect(useSheet.getState()).toMatchObject({
    mode: "Habits",
    target: id,
    initialDay: day,
  });
  expect(timeline(sql, id).at(day).amount).toBe(0);
  await fireEvent.press(screen.getByLabelText("Log Water, 0 of 3"));
  expect(timeline(sql, id).at(day).amount).toBe(1);
});
test("event reminders with app permission have no additional enable step", async () => {
  useSheet.getState().show("Reminder");
  await render(
    <Session.Provider value={value()}>
      <EventForm done={jest.fn()} />
    </Session.Provider>,
  );
  expect(screen.getByText(/Reminders · At start/)).toBeTruthy();
  expect(screen.queryByText("Allow notifications")).toBeNull();
  await fireEvent.press(screen.getByText("Repeat, reminders & details"));
  expect(screen.getByText("At start")).toBeTruthy();
  expect(screen.queryByText("Allow notifications")).toBeNull();
});
test("manual records surface even without Planner onboarding, custom layouts remain intentional", async () => {
  const day = "2026-12-15";
  for (let i = 1; i <= 8; i++) {
    saveEvent(sql, {
      ...fresh(day),
      title: "Meeting " + i,
      starts: "",
      ends: "",
    });
    saveTask(sql, "p", { ...blank(day), title: "Item " + i }, day);
  }
  saveHabit(sql, { ...blankHabit(day), name: "Read today" }, day);
  const style = appearance(sql);
  expect(homeWidgets(sql, { ...style, widgets: null }, [])).toEqual(
    expect.arrayContaining(["Agenda", "Tasks", "Habits", "Savings", "Notes"]),
  );
  expect(homeWidgets(sql, { ...style, widgets: ["Focus"] }, [])).toEqual([
    "Focus",
  ]);
  await render(
    <Session.Provider value={value()}>
      <Tile name="Agenda" day={day} />
      <Tile name="Tasks" day={day} />
      <Tile name="Habits" day={day} />
    </Session.Provider>,
  );
  expect(screen.getByText("Read today")).toBeTruthy();
  await fireEvent.press(screen.getByText(/Show more events/));
  await fireEvent.press(screen.getByText(/Show more tasks/));
  expect(screen.getByText("Meeting 8")).toBeTruthy();
  expect(screen.getByText("Item 8")).toBeTruthy();
  await fireEvent.press(screen.getByText("Meeting 8"));
  expect(useSheet.getState().mode).toBe("Event");
});
test("Today identifies manual calendar and savings reminders by name", () => {
  const event = saveEvent(sql, {
    ...fresh("2026-12-15"),
    title: "Studio review",
  });
  for (const [kind, record, fire] of [
    ["Event", event, 4],
    ["Goal", "g", 5],
  ] as const) {
    sql.runSync(
      "INSERT INTO notification_jobs(id,scope,kind,record,day,fire,state,revision) VALUES(?,?,?,?,'2026-12-15',?,'Scheduled','')",
      kind,
      kind === "Event" ? "calendar" : "finance",
      kind,
      record,
      fire,
    );
  }
  expect(reminders(sql, 2, 7).map((r) => r.title)).toEqual([
    "Studio review",
    "Laptop",
  ]);
});

test("background choices are local, keep cold start protection and respect both lock methods", () => {
  const backup = snapshotText(sql);
  expect(lockDelay(backgroundPolicy(sql))).toBe("Immediately");
  setLockDelay(sql, "Only on launch");
  expect(shouldLock(backgroundPolicy(sql), true, 3600000)).toBe(false);
  expect(requiresUnlock(policy(sql), true)).toBe(true);
  changePin(sql, "", "987543");
  expect(shouldLock(backgroundPolicy(sql), false, 3600000)).toBe(false);
  expect(requiresUnlock(policy(sql), false)).toBe(true);
  expect(snapshotText(sql)).toBe(backup);
  for (const minutes of [1, 5, 15] as const) {
    setLockDelay(sql, `${minutes} min`);
    expect(shouldLock(backgroundPolicy(sql), false, minutes * 60000 - 1)).toBe(
      false,
    );
    expect(shouldLock(backgroundPolicy(sql), false, minutes * 60000)).toBe(
      true,
    );
  }
  setLockDelay(sql, "Immediately");
  expect(shouldLock(backgroundPolicy(sql), false, 0)).toBe(true);
  expect(() => changePin(sql, "111111", "")).toThrow();
  changePin(sql, "987543", "");
  expect(shouldLock(backgroundPolicy(sql), false, 600000)).toBe(false);
  expect(shouldLock(backgroundPolicy(sql), true, 0)).toBe(true);
});
test("PIN and biometric screens offer only enabled methods and clear the PIN when switching", async () => {
  const initial = AppState.currentState;
  AppState.currentState = "active";
  try {
    const unlock = jest.fn();
    const view = await render(
      <UnlockScreen sql={sql} biometric unlock={unlock} />,
    );
    expect(screen.queryByText("Use PIN instead")).toBeNull();
    jest
      .mocked(authenticate)
      .mockResolvedValueOnce({ ok: false, message: "Cancelled" });
    await fireEvent.press(screen.getByText("Unlock with biometrics"));
    expect(unlock).not.toHaveBeenCalled();
    changePin(sql, "", "934855");
    await view.rerender(<UnlockScreen sql={sql} biometric unlock={unlock} />);
    await fireEvent.press(screen.getByText("Use PIN instead"));
    await fireEvent.changeText(screen.getByLabelText("PIN"), "934855");
    await fireEvent.press(screen.getByText("Use biometrics instead"));
    await fireEvent.press(screen.getByText("Use PIN instead"));
    expect(screen.getByLabelText("PIN").props.value).toBe("");
    await view.rerender(
      <UnlockScreen key="pin" sql={sql} biometric={false} unlock={unlock} />,
    );
    expect(screen.queryByText("Use biometrics instead")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("PIN"), "111111");
    await fireEvent.press(screen.getByText("Unlock with PIN"));
    expect(screen.getByText(/Incorrect PIN/)).toBeTruthy();
    expect(unlock).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("PIN"), "934855");
    await fireEvent.press(screen.getByText("Unlock with PIN"));
    expect(unlock).toHaveBeenCalledTimes(1);
  } finally {
    AppState.currentState = initial;
  }
});
test("launch only needs verification and disabling biometrics leaves a PIN intact", async () => {
  const initial = AppState.currentState;
  AppState.currentState = "active";
  try {
    const session = value();
    session.p.lock = true;
    session.edit = jest.fn();
    changePin(sql, "", "817345");
    await render(
      <Session.Provider value={session}>
        <AppLockSettings />
      </Session.Provider>,
    );
    await fireEvent.press(screen.getByText("Only on launch"));
    expect(backgroundPolicy(sql).launchOnly).toBe(false);
    await fireEvent.changeText(screen.getByLabelText("Current PIN"), "817345");
    await fireEvent.press(screen.getByText("Confirm PIN"));
    expect(backgroundPolicy(sql).launchOnly).toBe(true);
    jest.mocked(authenticate).mockResolvedValueOnce({ ok: true });
    await fireEvent.press(screen.getByText("Disable biometric lock"));
    expect(session.edit).toHaveBeenCalledWith(
      expect.objectContaining({ lock: false }),
    );
    expect(requiresUnlock(policy(sql), false)).toBe(true);
  } finally {
    AppState.currentState = initial;
  }
});

test("photo input allows device image types up to the exact limit, preserving the previous photo on rejection", () => {
  expect(photoSizeError(0)).toMatch(/empty/);
  expect(photoSizeError(photoLimit)).toBe("");
  expect(photoSizeError(photoLimit + 1)).toMatch(/10 MB/);
  const webp = photoURI("UklGRgAAAABXRUJQ", undefined);
  expect(webp.startsWith("data:image/webp;")).toBe(true);
  expect(photoURI("R0lGODlh", undefined)).toContain("image/gif");
  expect(photoURI("iVBORw0KGgo=", undefined)).toContain("image/png");
  expect(photoURI("/9j/AAAA", undefined)).toContain("image/jpeg");
  expect(() => photoURI("AAAA", "text/plain")).toThrow();
  expect(validPhoto("data:image/png;base64,%%%%")).toBe(false);
  const info = local(sql);
  savePersonal(sql, "p", "Owner", info, webp);
  expect(avatar(sql)).toBe(webp);
  const exact = photoURI(
    Buffer.alloc(photoLimit).toString("base64"),
    "image/heic",
  );
  expect(validPhoto(exact)).toBe(true);
  expect(() =>
    savePersonal(sql, "p", "Rejected", info, exact.slice(0, -2) + "A="),
  ).toThrow();
  expect(avatar(sql)).toBe(webp);
  expect(snapshotText(sql)).not.toContain(webp);
  sql.execSync(
    "BEGIN;PRAGMA defer_foreign_keys=ON;UPDATE profile SET id='other'",
  );
  try {
    expect(avatar(sql)).toBe("");
  } finally {
    sql.execSync("ROLLBACK");
  }
  expect(avatar(sql)).toBe(webp);
  savePersonal(sql, "p", "Owner", info, "");
  expect(avatar(sql)).toBe("");
});
test("alerts separate the record, time and state and let users filter unread history", async () => {
  const now = Date.now();
  sql.runSync(
    "INSERT INTO notification_jobs(id,scope,kind,record,day,fire,state,revision) VALUES('up','task','Task','t','2026-12-15',?,'Scheduled','')",
    now + 600000,
  );
  for (let i = 0; i < 2; i++)
    sql.runSync(
      "INSERT INTO notification_history(job,action,created) VALUES('up','Opened',?)",
      now - i * 86400000,
    );
  const log = alertHistory(sql, 1, false);
  expect(log).toMatchObject([{ title: "Call studio", created: now, seen: 0 }]);
  markRead(sql, log[0]!.id);
  expect(alertHistory(sql, 24, true)).toHaveLength(1);
  await render(
    <Session.Provider value={value()}>
      <Alerts />
    </Session.Provider>,
  );
  expect(screen.getByText("Call studio")).toBeTruthy();
  expect(screen.getByText("Task · Scheduled")).toBeTruthy();
  await fireEvent.press(screen.getByText("History"));
  expect(screen.getAllByText("Call studio")).toHaveLength(2);
  await fireEvent.press(screen.getByText("Unread"));
  expect(screen.getAllByText("Call studio")).toHaveLength(1);
  await fireEvent.press(screen.getByText("Call studio"));
  expect(useSheet.getState()).toMatchObject({ mode: "Notice", target: "up" });
  expect(alertHistory(sql, 24, true)).toEqual([]);
});
test("edit profile accepts the image family and shows the size error next to the picker", async () => {
  const session = value();
  session.p.name = "Owner";
  session.p.created = 1;
  session.p.id = "p";
  useSheet.getState().show("Edit profile");
  const dirty = { current: false };
  jest.mocked(getDocumentAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [
      {
        uri: "file:///cache/sample.webp",
        mimeType: "image/webp",
        name: "sample.webp",
        lastModified: 1,
      },
    ],
  });
  await render(
    <Session.Provider value={session}>
      <Settings group="Profile" dirty={dirty} />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Choose photo"));
  expect(getDocumentAsync).toHaveBeenCalledWith(
    expect.objectContaining({ type: "image/*" }),
  );
  expect(screen.getByText(/over 10 MB/)).toBeTruthy();
  expect(dirty.current).toBe(false);
  expect(avatar(sql)).toBe("");
});
