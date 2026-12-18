import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { allocation, amount, dateValid, InputError, shift } from "./ledger";

export const cycles = [
  "Once",
  "Weekly",
  "Monthly",
  "Quarterly",
  "Yearly",
] as const;
export const types = ["Subscription", "Bill", "Borrowed", "Lent"] as const;
type Cycle = (typeof cycles)[number];
export type Kind = (typeof types)[number];
export type PlanInput = {
  name: string;
  kind: Kind;
  account: string;
  category: string;
  amount: string;
  due: string;
  cycle: Cycle;
  automatic: boolean;
  reminder: boolean;
};
export type Plan = Omit<
  PlanInput,
  "amount" | "automatic" | "reminder" | "category"
> & {
  id: string;
  amount: number;
  automatic: number;
  reminder: number;
  category: string | null;
  anchor: string;
  state: "Active" | "Paused" | "Settled" | "Cancelled";
  paid: number;
  wallet: string;
  archived: number;
};
export type GoalInput = {
  name: string;
  account: string;
  target: string;
  due: string;
  priority: string;
  notes: string;
  icon: string;
  colour: string;
  reminder: boolean;
};
export type Goal = Omit<GoalInput, "target" | "reminder"> & {
  updated: number;
  target: number;
  id: string;
  reminder: number;
  started: string;
  total: number;
  wallet: string;
  archived: number;
};
export const debt = (k: Kind) => k === "Borrowed" || k === "Lent";
export function days(a: string, b: string) {
  return (
    (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000
  );
}
export function plus(day: string, n: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function endOfMonth(month: string) {
  return plus(shift(month, 1) + "-01", -1);
}
export function nextDue(due: string, cycle: Cycle, anchor: string) {
  if (cycle === "Once") return null;
  if (cycle === "Weekly") return plus(due, 7);
  const month = shift(
    due.slice(0, 7),
    cycle === "Monthly" ? 1 : cycle === "Quarterly" ? 3 : 12,
  );
  const desired = month + anchor.slice(7),
    last = endOfMonth(month);
  return desired > last ? last : desired;
}
function check(sql: DB, d: { name: string; account: string; due: string }) {
  if (!d.name.trim() || d.name.trim().length > 80)
    throw new InputError("Enter a name of 1–80 characters.");
  if (!dateValid(d.due) || d.due < "1900-01-01" || d.due > "2199-12-31")
    throw new InputError("Enter a valid date between 1900 and 2199.");
  if (
    !sql.getFirstSync(
      "SELECT id FROM accounts WHERE id=? AND archived=0",
      d.account,
    )
  )
    throw new InputError("Select an active account.");
}
export function createGoal(sql: DB, d: GoalInput, today: string) {
  check(sql, d);
  const id = randomUUID(),
    now = Date.now();
  sql.runSync(
    "INSERT INTO goals(id,name,account,target,due,priority,notes,icon,colour,reminder,started,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
    id,
    d.name.trim(),
    d.account,
    amount(d.target),
    d.due,
    d.priority,
    d.notes.trim(),
    d.icon,
    d.colour,
    +d.reminder,
    today,
    now,
    now,
  );
  return id;
}
export function goals(sql: DB, today: string) {
  return sql
    .getAllSync<Goal>(
      `SELECT g.*,a.name wallet,a.archived,coalesce((SELECT sum(amount) FROM contributions WHERE goal=g.id),0) total FROM goals g JOIN accounts a ON a.id=g.account ORDER BY CASE priority WHEN 'High' THEN 0 WHEN 'Normal' THEN 1 ELSE 2 END,due`,
    )
    .map((g) => {
      const progress = allocation(BigInt(g.total), g.target),
        left = progress.remaining;
      const months = BigInt(
        Math.max(
          1,
          (Number(g.due.slice(0, 4)) - Number(today.slice(0, 4))) * 12 +
            Number(g.due.slice(5, 7)) -
            Number(today.slice(5, 7)) +
            1,
        ),
      );
      const elapsed = days(g.started, today);
      const wait =
        g.total > 0 && elapsed > 0
          ? (left * BigInt(elapsed) + BigInt(g.total) - 1n) / BigInt(g.total)
          : null;
      return {
        ...g,
        ...progress,
        suggested: (left + months - 1n) / months,
        estimate:
          wait !== null && wait <= 36500n ? plus(today, Number(wait)) : null,
      };
    });
}
export function contribute(
  sql: DB,
  id: string,
  raw: string,
  withdraw: boolean,
  today: string,
) {
  const value = amount(raw) * (withdraw ? -1 : 1);
  let completed = false;
  sql.withTransactionSync(() => {
    const g = goals(sql, today).find((x) => x.id === id);
    if (!g) throw new InputError("Goal unavailable.");
    if (g.total + value < 0 || g.total + value > g.target)
      throw new InputError("Keep the allocation between zero and the target.");
    if (!withdraw) {
      if (g.archived) throw new InputError("Restore the linked account first.");
      if (unallocated(sql, g.account) < BigInt(value))
        throw new InputError("Not enough unallocated money in this account.");
    }
    const now = Date.now();
    sql.runSync(
      "INSERT INTO contributions VALUES(?,?,?,?,?,?)",
      randomUUID(),
      id,
      value,
      today,
      now,
      now,
    );
    completed = g.total + value === g.target;
  });
  return completed;
}
export function createPlan(sql: DB, d: PlanInput) {
  check(sql, d);
  const now = Date.now(),
    id = randomUUID(),
    loan = debt(d.kind);
  sql.runSync(
    "INSERT INTO obligations(id,name,kind,account,category,amount,cycle,anchor,due,state,automatic,reminder,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    id,
    d.name.trim(),
    d.kind,
    d.account,
    loan ? null : d.category || null,
    amount(d.amount),
    loan ? "Once" : d.cycle,
    d.due,
    d.due,
    "Active",
    loan ? 0 : +d.automatic,
    +d.reminder,
    now,
    now,
  );
  return id;
}
export function plans(sql: DB) {
  return sql.getAllSync<Plan>(
    `SELECT o.*,a.name wallet,a.archived,CASE WHEN o.kind IN ('Borrowed','Lent') THEN coalesce((SELECT sum(abs(l.amount)) FROM payments p JOIN ledger l ON l.id=p.ledger_id WHERE p.obligation=o.id),0) ELSE 0 END paid FROM obligations o JOIN accounts a ON o.account=a.id ORDER BY o.due,o.created`,
  );
}
export function state(
  sql: DB,
  id: string,
  next: "Paused" | "Active" | "Cancelled",
  resumeDay?: string,
) {
  const plan = plans(sql).find((x) => x.id === id);
  if (!plan || plan.state === "Settled" || plan.state === "Cancelled")
    throw new InputError("This plan has ended.");
  let due = plan.due;
  if (next === "Active" && resumeDay && plan.cycle !== "Once")
    while (due < resumeDay) due = nextDue(due, plan.cycle, plan.anchor)!;
  sql.runSync(
    "UPDATE obligations SET state=?,due=?,updated=? WHERE id=?",
    next,
    due,
    Date.now(),
    id,
  );
}
export function payments(sql: DB, id: string) {
  return sql.getAllSync<{
    id: string;
    ledger_id: string;
    day: string;
    amount: number;
    occurrence: string;
  }>(
    "SELECT p.id,p.ledger_id,l.day,l.amount,p.occurrence FROM payments p JOIN ledger l ON l.id=p.ledger_id WHERE p.obligation=? ORDER BY p.rowid DESC",
    id,
  );
}
// Expected due date and paid-to-date guard against repeated taps from a stale screen.
export function pay(sql: DB, expected: Plan, day: string, partial?: string) {
  sql.withTransactionSync(() => {
    const p = plans(sql).find((x) => x.id === expected.id);
    if (
      !p ||
      p.state !== "Active" ||
      p.due !== expected.due ||
      p.paid !== expected.paid
    )
      throw new InputError("Payment already processed or schedule changed.");
    if (p.archived) throw new InputError("Restore the linked account first.");
    if (!dateValid(day)) throw new InputError("Invalid payment date.");
    const loan = debt(p.kind),
      value = loan && partial ? amount(partial) : p.amount - p.paid;
    if (value > p.amount - p.paid)
      throw new InputError("Payment exceeds the outstanding amount.");
    const now = Date.now(),
      ledger = randomUUID(),
      occurrence = loan ? p.due + ":" + p.paid : p.due;
    sql.runSync(
      `INSERT INTO ledger(id,created,updated,kind,amount,account,destination,category,method,day,time,description,tags) VALUES(?,?,?,?,?,?,NULL,?,'Other',?,?,?,?)`,
      ledger,
      now,
      now,
      loan ? "Adjustment" : "Expense",
      p.kind === "Borrowed" ? -value : value,
      p.account,
      p.category,
      day,
      new Date(now).toTimeString().slice(0, 5),
      p.name,
      p.kind,
    );
    sql.runSync(
      "INSERT INTO payments VALUES(?,?,?,?,?,?)",
      randomUUID(),
      p.id,
      occurrence,
      ledger,
      now,
      now,
    );
    const next = nextDue(p.due, p.cycle, p.anchor);
    sql.runSync(
      "UPDATE obligations SET due=?,state=?,updated=? WHERE id=?",
      next ?? p.due,
      next || value + p.paid < p.amount ? "Active" : "Settled",
      now,
      p.id,
    );
  });
}
export function undo(sql: DB, id: string, expected: string) {
  sql.withTransactionSync(() => {
    const last = payments(sql, id)[0];
    if (!last || last.id !== expected)
      throw new InputError("Payment history changed.");
    sql.runSync("DELETE FROM payments WHERE id=?", last.id);
    sql.runSync("DELETE FROM ledger WHERE id=?", last.ledger_id);
    sql.runSync(
      "UPDATE obligations SET due=?,state=CASE WHEN state IN ('Cancelled','Paused') THEN state WHEN automatic=1 THEN 'Paused' ELSE 'Active' END,updated=? WHERE id=?",
      last.occurrence.slice(0, 10),
      Date.now(),
      id,
    );
  });
}
export function catchUp(sql: DB, today: string) {
  let count = 0;
  for (const item of plans(sql)) {
    let p = item;
    while (
      p.automatic &&
      p.state === "Active" &&
      !p.archived &&
      p.due <= today &&
      count < 100
    ) {
      pay(sql, p, p.due);
      count++;
      const next = nextDue(p.due, p.cycle, p.anchor);
      if (!next) break;
      p = { ...p, due: next };
    }
  }
  return count;
}
export function costs(list: Plan[]) {
  let annual = 0n;
  for (const p of list)
    if (p.kind === "Subscription" && p.state === "Active")
      annual +=
        BigInt(p.amount) *
        BigInt(
          { Weekly: 52, Monthly: 12, Quarterly: 4, Yearly: 1, Once: 0 }[
            p.cycle
          ],
        );
  return { annual, monthly: (annual + 6n) / 12n };
}
export function unallocated(sql: DB, account: string) {
  const row = sql.getFirstSync<{
    opening: number;
    posted: string;
    reserved: string;
  }>(
    `SELECT opening,CAST(coalesce((SELECT sum(delta) FROM postings WHERE account=a.id),0) AS TEXT) posted,CAST(coalesce((SELECT sum(c.amount) FROM contributions c JOIN goals g ON c.goal=g.id WHERE g.account=a.id),0) AS TEXT) reserved FROM accounts a WHERE id=?`,
    account,
  )!;
  return BigInt(row.opening) + BigInt(row.posted) - BigInt(row.reserved);
}

export function changeGoal(sql: DB, g: Goal, d: GoalInput) {
  check(sql, d);
  const target = amount(d.target);
  sql.withTransactionSync(() => {
    const current = sql.getFirstSync<{ n: number; total: number }>(
      "SELECT count(*) n,coalesce(sum(amount),0) total FROM contributions WHERE goal=?",
      g.id,
    )!;
    if (current.n && d.account !== g.account)
      throw new InputError(
        "A goal with a contribution history must keep its original account.",
      );
    if (target < current.total)
      throw new InputError(
        "The target cannot be lower than the amount set aside.",
      );
    if (
      !sql.runSync(
        "UPDATE goals SET name=?,target=?,account=?,due=?,priority=?,notes=?,icon=?,colour=?,reminder=?,updated=? WHERE id=? AND updated=?",
        d.name.trim(),
        target,
        d.account,
        d.due,
        d.priority,
        d.notes.trim(),
        d.icon,
        d.colour,
        +d.reminder,
        Math.max(Date.now(), g.updated + 1),
        g.id,
        g.updated,
      ).changes
    )
      throw new InputError("Goal changed. Reopen it and try again.");
  });
}
export function deleteGoal(sql: DB, g: Goal) {
  sql.withTransactionSync(() => {
    const total = sql.getFirstSync<{ n: number }>(
      "SELECT coalesce(sum(amount),0) n FROM contributions WHERE goal=?",
      g.id,
    )!.n;
    if (total !== g.total)
      throw new InputError("Savings changed. Review the goal before deleting.");
    sql.runSync("DELETE FROM contributions WHERE goal=?", g.id);
    if (
      !sql.runSync(
        "DELETE FROM goals WHERE id=? AND updated=?",
        g.id,
        g.updated,
      ).changes
    )
      throw new InputError("Goal changed. Reopen it and try again.");
  });
}
