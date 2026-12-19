import type { SQLiteDatabase } from "expo-sqlite";
import { migrations } from "../src/core/migrations";
import {
  clients,
  clientBlank,
  saveClient,
  saveWork,
  workDraft,
  profit,
  activity,
  listWork,
  available,
  appointment,
  resource,
  attachWork,
} from "../src/core/work";
import { saveTransaction, Draft, balances } from "../src/core/ledger";
import { blank, saveTask, complete } from "../src/core/tasks";
import { agenda, saveEvent, removeEvent, events } from "../src/core/calendar";
import { calendarJobs } from "../src/core/notices";
import { startFocus, control, preferences } from "../src/core/focus";
import { search } from "../src/core/search";
import { Session, useSheet } from "../src/core/session";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { Workspace } from "../src/features/Workspace";
jest.mock("expo-notifications", () => ({}));
jest.mock("../src/core/device", () => ({ verify: jest.fn() }));
jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
jest.mock("expo-file-system/legacy", () => ({ StorageAccessFramework: {} }));
jest.mock("expo-document-picker", () => ({}));
jest.mock("expo-file-system", () => ({}));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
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
const day = "2026-12-15";
const session = {
  c: { sql },
  p: { id: "p", currency: "INR" },
  wallets: [],
  items: [],
  refresh: jest.fn(),
} as unknown as NonNullable<React.ContextType<typeof Session>>;
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;" + migrations.slice(0, 5).join("\n"));
  db.exec(`INSERT INTO profile VALUES('p',1,1,'Owner','INR','Light','[]',0);
INSERT INTO entries VALUES('n',1,2,'p','Note','Café sketches','2026-12-15',0);
INSERT INTO entries VALUES('t',1,2,'p','Task','Call studio','2026-12-15',0);
INSERT INTO projects VALUES('pr','Studio','','Freelance','','Normal','Clay','Folder','Active',1,2);
INSERT INTO task_notes VALUES('t','n');
INSERT INTO project_notes VALUES('pr','n');
INSERT INTO accounts VALUES('a',0,0,'p','Studio bank','Bank','INR',500,0);
INSERT INTO ledger VALUES('l',0,0,'Expense',350,'a',NULL,NULL,'Cash','2026-12-15','12:00','Studio lunch','');
`);
  db.exec(migrations.slice(5).join("\n"));
  useSheet.getState().show(null);
});
afterEach(() => db.close());
const client = () =>
  saveClient(sql, { ...clientBlank, name: "Nila", business: "Print studio" });
const project = () =>
  saveWork(sql, {
    ...workDraft(sql, "Freelance", day),
    name: "Website",
    client: client(),
    quote: "1000.10",
    deadline: day,
  });
const income: Draft = {
  account: "a",
  kind: "Income",
  amount: "100.05",
  description: "Advance",
  day,
  time: "10:00",
  category: "",
  destination: "",
  method: "UPI",
  tags: "",
};
const job = () =>
  saveWork(sql, {
    ...workDraft(sql, "Application", day),
    company: "Oak",
    role: "Engineer",
    notes: ["n"],
  });
test("legacy freelance project retains its notes and ledger links on upgrade", () => {
  db.exec("INSERT INTO project_ledger VALUES('pr','l')");
  const d = workDraft(sql, "Freelance", day, "pr");
  expect(d.notes).toEqual(["n"]);
  expect(d.transactions).toEqual(["l"]);
  saveWork(sql, { ...d, start: day, client: client(), quote: "50" }, "pr");
  expect(profit(sql, "pr", day)).toMatchObject({
    realized: -350n,
    estimated: 4650n,
  });
  expect(listWork(sql, "Freelance")[0]?.detail).toBe("Nila");
});
test("client updates reject stale and invalid edits", () => {
  client();
  const prior = clients(sql)[0]!;
  expect(() => saveClient(sql, { ...prior, email: "bad" }, prior)).toThrow();
  saveClient(sql, { ...prior, phone: "123" }, prior);
  expect(() => saveClient(sql, prior, prior)).toThrow();
  expect(clients(sql)[0]?.phone).toBe("123");
});
test("advances, partial payments, costs, refunds and future income are distinct", () => {
  const id = project();
  for (const p of [
    income,
    { ...income, amount: "200.15" },
    { ...income, kind: "Expense" as const, amount: "90" },
    { ...income, kind: "Refund" as const, amount: "10" },
    { ...income, day: "2026-12-16", amount: "800" },
  ])
    saveTransaction(sql, p, undefined, id);
  expect(profit(sql, id, day)).toMatchObject({
    received: 30020n,
    cost: 8000n,
    realized: 22020n,
    estimated: 92010n,
    outstanding: 69990n,
    credit: 0n,
  });
  expect(profit(sql, id, "2026-12-16")).toMatchObject({
    outstanding: 0n,
    credit: 10010n,
  });
  expect(balances(sql).get("a")).toBe(101670n);
  expect(activity(sql, id).history).toHaveLength(6);
});
test("failed link rolls back ledger and invalid quote rolls back project", () => {
  expect(() => saveTransaction(sql, income, undefined, "bad")).toThrow();
  expect(() =>
    saveWork(sql, {
      ...workDraft(sql, "Freelance", day),
      name: "Wrong",
      client: client(),
      quote: "-5",
    }),
  ).toThrow();
  expect(listWork(sql, "Freelance")).toHaveLength(1);
  expect(available(sql, "")).toHaveLength(1);
});
test("existing postings cannot be claimed twice and finance edits change live totals", () => {
  const id = project(),
    d = workDraft(sql, "Freelance", day, id);
  saveWork(sql, { ...d, transactions: ["l", "l"] }, id);
  expect(available(sql, "")).toHaveLength(0);
  expect(() =>
    saveWork(sql, { ...d, name: "Conflict", transactions: ["l"] }),
  ).toThrow();
  expect(profit(sql, id, day).entries).toHaveLength(1);
  saveTransaction(sql, income, "l");
  expect(profit(sql, id, day).received).toBe(10005n);
  db.exec("DELETE FROM ledger WHERE id='l'");
  expect(profit(sql, id, day).entries).toHaveLength(0);
});
test("deadline appears once and completed projects disappear from agenda", () => {
  const id = project();
  expect(agenda(sql, day, day, "Website")).toHaveLength(1);
  saveWork(
    sql,
    { ...workDraft(sql, "Freelance", day, id), status: "Finished" },
    id,
  );
  expect(agenda(sql, day, day, "Website")).toHaveLength(0);
});
test("applications retain linked notes, stage changes and scheduled interviews", () => {
  const id = job(),
    d = workDraft(sql, "Application", day, id);
  expect(d.notes).toEqual(["n"]);
  saveWork(sql, { ...d, stage: "Interview" }, id);
  const e = saveEvent(sql, appointment(day, id, d.name, "Interview"));
  expect(agenda(sql, day, day, "Interview").map((r) => r.id)).toContain(e);
  expect(
    calendarJobs(sql, new Date(day + "T08:00").getTime()).find(
      (j) => j.record === e,
    )?.fire,
  ).toBe(new Date(day + "T08:30").getTime());
  removeEvent(sql, events(sql, day)[0]!);
  expect(activity(sql, id).events).toHaveLength(0);
  expect(activity(sql, id).history.map((h) => h.action)).toContain(
    "Application · Interview",
  );
  expect(search(sql, "Oak", "Application")[0]?.id).toBe(id);
});
test.each(["Payment reminder", "Follow-up", "Study block"] as const)(
  "%s reuses calendar scheduling",
  (purpose) => {
    const id = job();
    saveEvent(sql, appointment(day, id, "Example", purpose));
    expect(activity(sql, id).events[0]?.title).toContain(purpose);
  },
);
test("learning resources, tasks and study sessions share one goal", () => {
  const id = saveWork(sql, {
    ...workDraft(sql, "Learning", day),
    name: "Design",
    skill: "Typography",
  });
  const task = saveTask(sql, "p", { ...blank(day, id), title: "Read" }, day);
  expect(agenda(sql, day, day, "Read")[0]?.id).toBe(task);
  complete(sql, [task], true, day);
  resource(sql, id, "Reading list", "https://example.org");
  expect(() => resource(sql, id, "Invalid", "javascript:alert(1)")).toThrow();
  const timer = startFocus(
    sql,
    {
      mode: "Stopwatch",
      category: "Study",
      task: null,
      project: id,
      alerts: 0,
    },
    preferences(sql),
    1000,
  );
  control(sql, timer, "Stop", 61000);
  expect(activity(sql, id)).toMatchObject({
    focus: 60000,
    tasks: [{ done: 1 }],
    resources: [{ title: "Reading list" }],
  });
  expect(search(sql, "Reading list", "Learning")[0]?.id).toBe(id);
});
test("contract and resume files require a valid project, type and size", () => {
  const id = project();
  attachWork(sql, id, "terms.pdf", "application/pdf", "JVBERg==");
  expect(() =>
    attachWork(sql, id, "large.txt", "text/plain", "x".repeat(1400001)),
  ).toThrow();
  expect(() => attachWork(sql, id, "bad", "application/zip", "a")).toThrow();
  expect(() => attachWork(sql, "bad", "x", "text/plain", "x")).toThrow();
});
test("workspace opens a payment form for the right project", async () => {
  const id = project();
  await render(
    <Session.Provider value={session}>
      <Workspace section="Freelance" target={id} />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Record payment"));
  expect(useSheet.getState()).toMatchObject({
    mode: "Income",
    initialProject: id,
  });
});
test("interview form carries the application identity and purpose", async () => {
  const id = job();
  await render(
    <Session.Provider value={session}>
      <Workspace section="Application" target={id} />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Interview"));
  expect(useSheet.getState()).toMatchObject({
    mode: "Event",
    initialProject: id,
    purpose: "Interview",
  });
});
test("a stale edit cannot detach payments added after the form opened", () => {
  const id = project(),
    draft = workDraft(sql, "Freelance", day, id);
  saveTransaction(sql, income, undefined, id);
  expect(() => saveWork(sql, draft, id)).toThrow(/changed/);
  expect(profit(sql, id, day).received).toBe(10005n);
});
test("new application can be created in the workspace", async () => {
  await render(
    <Session.Provider value={session}>
      <Workspace section="Application" />
    </Session.Provider>,
  );
  await fireEvent.changeText(screen.getByLabelText("Company"), "Acorn");
  await fireEvent.changeText(screen.getByLabelText("Job role"), "Analyst");
  await fireEvent.press(screen.getByText("Save application"));
  expect(listWork(sql, "Application")[0]?.name).toBe("Acorn · Analyst");
  expect(useSheet.getState().target).toBe(listWork(sql, "Application")[0]?.id);
});
test("workspace cards open the selected record and keep sections separate", async () => {
  const id = project();
  await render(
    <Session.Provider value={session}>
      <Workspace />
    </Session.Provider>,
  );
  expect(screen.getByText("Nila")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Freelance" }));
  await fireEvent.press(screen.getByText("Website"));
  expect(useSheet.getState()).toMatchObject({ mode: "Freelance", target: id });
});
