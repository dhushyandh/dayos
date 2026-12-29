import type { SQLiteDatabase } from "expo-sqlite";
import { migrations } from "../src/core/migrations";
import {
  balances,
  recentPurposes,
  renameAccount,
  report,
  archive,
  categorySave,
  history,
  saveTransaction,
  saveBudget,
  remove,
  Draft,
  money,
  shift,
  dateValid,
  decimal,
} from "../src/core/ledger";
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
const base: Draft = {
  kind: "Expense",
  amount: "12.30",
  account: "a",
  destination: "",
  method: "UPI",
  category: "",
  day: "2026-12-16",
  time: "08:05",
  description: "",
  tags: "",
};
const filter = {
  query: "",
  account: "",
  category: "",
  from: "",
  to: "",
  kind: "",
};
const save = (changes: Partial<Draft> = {}) =>
  saveTransaction(sql, { ...base, ...changes });
const rows = () => history(sql, filter, 50);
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
test("v1 user rows, opening amounts, FTS survive the migration", () => {
  expect(
    db.prepare("SELECT archived,opening FROM accounts WHERE id=?").get("a"),
  ).toEqual({ opening: 121, archived: 0 });
  expect(
    db
      .prepare(
        "SELECT body FROM entry_search WHERE entry_search MATCH 'coffee'",
      )
      .get(),
  ).toEqual({ body: "coffee" });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(rows()).toHaveLength(0);
});
test("transfers change both accounts, never cash flow, edits and deletes reverse both sides", () => {
  const transfer = { ...base, kind: "Transfer" as const, destination: "b" };
  save(transfer);
  expect(balances(sql)).toEqual(
    new Map([
      ["a", -1230n],
      ["b", 1230n],
    ]),
  );
  expect(report(sql, "2026-12")).toMatchObject({
    net: 0n,
    spent: 0n,
    income: 0n,
  });
  const id = rows()[0]!.id;
  saveTransaction(
    sql,
    { ...transfer, amount: "0.01", account: "b", destination: "a" },
    id,
  );
  expect(balances(sql)).toEqual(
    new Map([
      ["a", 1n],
      ["b", -1n],
    ]),
  );
  remove(sql, "ledger", id);
  expect(balances(sql).size).toBe(0);
});
test("failed transfer edit leaves original entry intact", () => {
  save();
  const id = rows()[0]!.id;
  for (const destination of ["a", "", "unknown"])
    expect(() =>
      saveTransaction(sql, { ...base, kind: "Transfer", destination }, id),
    ).toThrow();
  db.exec("UPDATE accounts SET currency='EUR' WHERE id='b'");
  expect(() => save({ kind: "Transfer", destination: "b" })).toThrow();
  expect(rows()).toHaveLength(1);
  expect(balances(sql).get("a")).toBe(-1230n);
});
test("refunds offset expenses and budgets, adjustments affect only the account, limits upsert independently", () => {
  const category = categorySave(sql, "Food");
  saveBudget(sql, "2026-12", "", "30");
  saveBudget(sql, "2026-12", "", "20");
  saveBudget(sql, "2026-12", category, "10");
  save({ category });
  save({ category, kind: "Refund", amount: "2.00" });
  save({ kind: "Adjustment", amount: "-1.01" });
  save({ kind: "Income", amount: "35" });
  save({ amount: "0.15" });
  save({ day: "2027-01-01" });
  const r = report(sql, "2026-12");
  expect(r).toMatchObject({ spent: 1045n, income: 3500n, net: 2455n });
  expect(r.budgets).toHaveLength(2);
  expect(r.budgets[0]).toMatchObject({
    used: 1045n,
    remaining: 955n,
    percent: 52n,
  });
  expect(r.budgets[1]).toMatchObject({
    used: 1030n,
    remaining: -30n,
    percent: 103n,
    width: 100,
  });
  expect(balances(sql).get("a")).toBe(1124n);
  expect(report(sql, "2027-01").spent).toBe(1230n);
  expect(() => remove(sql, "categories", category)).toThrow();
  expect(() => categorySave(sql, "FOOD")).toThrow();
  categorySave(sql, "Meals", category);
  expect(report(sql, "2026-12").budgets[1]?.label).toBe("Meals");
});
test("search is literal, matches either transfer side and respects inclusive date and kind filters", () => {
  save({ kind: "Transfer", destination: "b", tags: "trip 5%" });
  save({ time: "08:06", description: "Train" });
  expect(
    history(
      sql,
      {
        ...filter,
        account: "b",
        query: "TRIP 5%",
        from: base.day,
        to: base.day,
      },
      10,
    ),
  ).toHaveLength(1);
  expect(
    history(sql, { ...filter, account: "b", kind: "Income" }, 10),
  ).toHaveLength(0);
  expect(history(sql, { ...filter, query: "' OR 1=1 --" }, 10)).toHaveLength(0);
  expect(history(sql, filter, 1)[0]?.description).toBe("Train");
});
test("archive preserves history, prevents new entries, permits restore and intentional duplicates", () => {
  save();
  archive(sql, "a", true);
  expect(() => save()).toThrow();
  expect(rows()).toHaveLength(1);
  archive(sql, "a", false);
  save();
  expect(new Set(rows().map((r) => r.id)).size).toBe(2);
  expect(balances(sql).get("a")).toBe(-2460n);
});
test("exact totals beyond Number safe integer range", () => {
  for (let i = 0; i < 100; i++) save({ amount: "999999999999.99" });
  expect(report(sql, "2026-12").spent).toBe(9999999999999900n);
  expect(decimal(balances(sql).get("a")!)).toBe("-99999999999999.00");
  expect(money("INR", -123456789n)).toBe("−₹12,34,567.89");
});
test("rejects bad amounts, impossible dates and invalid times", () => {
  for (const amount of ["", "0", "-2", "1e5", "12.345"])
    expect(() => save({ amount })).toThrow();
  expect(() => save({ day: "2026-02-29" })).toThrow();
  expect(() => save({ time: "24:00" })).toThrow();
  expect(dateValid("2028-02-29")).toBe(true);
  expect(shift("2026-12", 1)).toBe("2027-01");
});
test("renaming accounts preserves ledger references and prevents ambiguous names", () => {
  save();
  renameAccount(sql, "a", "Salary");
  expect(rows()[0]!.source).toBe("Salary");
  expect(() => renameAccount(sql, "b", " salary ")).toThrow();
  expect(balances(sql).get("a")).toBe(-1230n);
});
test("SQL rejects broken transfers and rolls back failed edits", () => {
  save();
  const before = rows()[0]!;
  expect(() =>
    db.exec("UPDATE ledger SET kind='Transfer',destination=account"),
  ).toThrow();
  expect(() =>
    saveTransaction(
      sql,
      { ...base, category: "missing", amount: "95" },
      before.id,
    ),
  ).toThrow();
  expect(rows()[0]).toEqual(before);
  expect(() => saveBudget(sql, "2026-12", "", "0")).toThrow();
});
test("recent purposes use only this wallet's expenses and retain the latest method", () => {
  save({ description: "Lunch", method: "Cash" });
  save({ description: "Lunch", method: "Card" });
  save({ description: "Salary", kind: "Income" });
  save({ description: "Travel", account: "b" });
  save({});
  expect(recentPurposes(sql, "a")).toEqual([
    { description: "Lunch", method: "Card", category: null },
  ]);
  expect(rows()).toHaveLength(5);
});
