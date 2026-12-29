import type { SQLiteDatabase } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { parseMoney } from "./schema";

export const kinds = [
  "Expense",
  "Income",
  "Transfer",
  "Refund",
  "Adjustment",
] as const;
export type Kind = (typeof kinds)[number];
export const methods = ["UPI", "Cash", "Card", "Bank", "Other"] as const;
export type Category = { id: string; name: string };
export type Draft = {
  kind: Kind;
  amount: string;
  account: string;
  destination: string;
  category: string;
  method: (typeof methods)[number];
  day: string;
  time: string;
  description: string;
  tags: string;
};
export type Transaction = Omit<Draft, "amount" | "destination" | "category"> & {
  id: string;
  amount: number;
  category: string | null;
  destination: string | null;
  source: string;
  target: string | null;
  label: string | null;
};
export type Filter = {
  query: string;
  account: string;
  category: string;
  kind: string;
  from: string;
  to: string;
};
export type Budget = {
  id: string;
  amount: number;
  category: string | null;
  label: string | null;
};
export class InputError extends Error {}
export function message(e: unknown) {
  return e instanceof InputError
    ? e.message
    : "Could not save. Check your entries and try again.";
}
export function decimal(n: number | bigint) {
  const v = BigInt(n),
    a = v < 0n ? -v : v;
  return (
    (v < 0n ? "-" : "") +
    String(a / 100n) +
    "." +
    String(a % 100n).padStart(2, "0")
  );
}
export function money(currency: string, n: number | bigint) {
  const [whole, cents] = decimal(n).replace("-", "").split(".");
  const prefix = currency === "INR" ? "₹" : currency + " ";
  // Group as digits to avoid a conversion to floating point on Android.
  const digits = whole!;
  const leading = digits.slice(0, -3);
  const formatted =
    currency === "INR" && leading
      ? leading.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + digits.slice(-3)
      : digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (n < 0 ? "−" : "") + prefix + formatted + "." + cents;
}
export function dateValid(s: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    !isNaN(Date.parse(s + "T00:00:00Z")) &&
    new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s
  );
}
export function shift(month: string, by: number) {
  const d = new Date(month + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}
export function amount(raw: string, signed = false) {
  let value: number;
  try {
    value = parseMoney(raw);
  } catch {
    throw new InputError("Enter up to 12 digits and two decimal places.");
  }
  if (!value || (!signed && value < 0))
    throw new InputError(
      signed
        ? "Enter a nonzero correction."
        : "Enter an amount greater than zero.",
    );
  return value;
}
export function allocation(spent: bigint, limit: number) {
  const cap = BigInt(limit),
    percent = (spent * 100n) / cap;
  return {
    percent,
    remaining: cap - spent,
    width: Number(percent < 0n ? 0n : percent > 100n ? 100n : percent),
  };
}
export function report(sql: SQLiteDatabase, month: string) {
  const groups = sql.getAllSync<{
    category: string | null;
    label: string | null;
    income: string;
    spent: string;
  }>(
    `
 SELECT category,c.name AS label,
 CAST(SUM(CASE WHEN l.kind='Income' THEN amount ELSE 0 END) AS TEXT) AS income,
 CAST(SUM(CASE WHEN l.kind='Expense' THEN amount WHEN l.kind='Refund' THEN -amount ELSE 0 END) AS TEXT) AS spent
 FROM ledger l LEFT JOIN categories c ON c.id=l.category
 WHERE day>=? AND day<? GROUP BY category ORDER BY CAST(spent AS INTEGER) DESC`,
    month + "-01",
    shift(month, 1) + "-01",
  );
  const income = groups.reduce((s, g) => s + BigInt(g.income), 0n);
  const spent = groups.reduce((s, g) => s + BigInt(g.spent), 0n);
  const budgets = sql
    .getAllSync<Budget>(
      "SELECT b.*,c.name AS label FROM budgets b LEFT JOIN categories c ON c.id=b.category WHERE month=? AND b.starts IS NULL ORDER BY label",
      month,
    )
    .map((b) => {
      const used = b.category
        ? BigInt(groups.find((g) => g.category === b.category)?.spent ?? 0)
        : spent;
      return { ...b, used, ...allocation(used, b.amount) };
    });
  return { income, spent, net: income - spent, groups, budgets };
}
export function balances(sql: SQLiteDatabase) {
  const rows = sql.getAllSync<{ account: string; delta: string }>(
    "SELECT account,CAST(SUM(delta) AS TEXT) AS delta FROM postings GROUP BY account",
  );
  return new Map(rows.map((r) => [r.account, BigInt(r.delta)]));
}
export function recentPurposes(sql: SQLiteDatabase, account: string) {
  return sql.getAllSync<{
    description: string;
    category: string | null;
    method: Draft["method"];
  }>(
    `SELECT description,category,method FROM (
 SELECT description,category,method,created,row_number() OVER (PARTITION BY lower(description) ORDER BY created DESC,rowid DESC) AS rank
 FROM (SELECT rowid,description,category,method,created FROM ledger
 WHERE kind='Expense' AND account=? AND description<>'' ORDER BY created DESC,rowid DESC LIMIT 40)
 ) WHERE rank=1 ORDER BY created DESC LIMIT 3`,
    account,
  );
}
export function saveTransaction(
  sql: SQLiteDatabase,
  d: Draft,
  id?: string,
  project?: string,
) {
  if (id && linked(sql, id))
    throw new InputError("Undo this payment in Plans first.");
  const value = amount(d.amount, d.kind === "Adjustment");
  if (!dateValid(d.day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time))
    throw new InputError("Use a valid date and 24-hour time.");
  const target = d.kind === "Transfer" ? d.destination : null;
  if (target !== null && (!target || target === d.account))
    throw new InputError("Choose a different receiving account.");
  const category = d.kind === "Transfer" ? null : d.category || null;
  const now = Date.now();
  sql.withTransactionSync(() => {
    const source = sql.getFirstSync<{ currency: string }>(
      "SELECT currency FROM accounts WHERE id=? AND archived=0",
      d.account,
    );
    if (!source) throw new InputError("Choose an active account.");
    if (
      target &&
      !sql.getFirstSync(
        "SELECT id FROM accounts WHERE id=? AND archived=0 AND currency=?",
        target,
        source.currency,
      )
    )
      throw new InputError("Select an active account in the same currency.");
    const fields = [
      d.kind,
      value,
      d.account,
      target,
      category,
      d.method,
      d.day,
      d.time,
      d.description.trim(),
      d.tags.trim(),
      now,
    ];
    if (id) {
      if (
        !sql.runSync(
          "UPDATE ledger SET kind=?,amount=?,account=?,destination=?,category=?,method=?,day=?,time=?,description=?,tags=?,updated=? WHERE id=?",
          ...fields,
          id,
        ).changes
      )
        throw new InputError("Entry no longer exists.");
    } else {
      const key = randomUUID();
      sql.runSync(
        "INSERT INTO ledger(kind,amount,account,destination,category,method,day,time,description,tags,updated,id,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        ...fields,
        key,
        now,
      );
      if (project) {
        if (
          !["Income", "Expense", "Refund"].includes(d.kind) ||
          !sql.getFirstSync(
            "SELECT 1 FROM freelance_projects WHERE project=?",
            project,
          )
        )
          throw new InputError(
            "Select a freelance project and income, expense or refund.",
          );
        sql.runSync("INSERT INTO project_ledger VALUES(?,?)", project, key);
      }
    }
  });
}
export function history(sql: SQLiteDatabase, f: Filter, limit: number) {
  const args: string[] = [],
    clauses: string[] = [];
  if (f.account) {
    clauses.push("(l.account=? OR l.destination=?)");
    args.push(f.account, f.account);
  }
  if (f.category) {
    clauses.push("l.category=?");
    args.push(f.category);
  }
  if (f.kind) {
    clauses.push("l.kind=?");
    args.push(f.kind);
  }
  if (f.from) {
    clauses.push("day>=?");
    args.push(f.from);
  }
  if (f.to) {
    clauses.push("day<=?");
    args.push(f.to);
  }
  if (f.query.trim()) {
    clauses.push(
      "instr(lower(l.description||' '||l.tags||' '||l.method||' '||a.name||' '||ifnull(b.name,'')||' '||ifnull(c.name,'')||' '||l.kind),lower(?))>0",
    );
    args.push(f.query.trim());
  }
  return sql.getAllSync<Transaction>(
    `SELECT l.*,a.name AS source,b.name AS target,c.name AS label FROM ledger l JOIN accounts a ON l.account=a.id LEFT JOIN accounts b ON l.destination=b.id LEFT JOIN categories c ON l.category=c.id ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY day DESC,time DESC,l.created DESC,l.id DESC LIMIT ?`,
    ...args,
    limit,
  );
}
export function categorySave(sql: SQLiteDatabase, raw: string, id?: string) {
  const name = raw.trim(),
    now = Date.now();
  if (!name || name.length > 48)
    throw new InputError("Use a category name of 1–48 characters.");
  if (
    sql.getFirstSync(
      "SELECT id FROM categories WHERE name=? AND id<>?",
      name,
      id ?? "",
    )
  )
    throw new InputError("This category already exists.");
  if (id) {
    sql.runSync(
      "UPDATE categories SET name=?,updated=? WHERE id=?",
      name,
      now,
      id,
    );
    return id;
  }
  const key = randomUUID();
  sql.runSync(
    "INSERT INTO categories(id,name,created,updated) VALUES(?,?,?,?)",
    key,
    name,
    now,
    now,
  );
  return key;
}
export function saveBudget(
  sql: SQLiteDatabase,
  month: string,
  category: string,
  raw: string,
) {
  const now = Date.now(),
    value = amount(raw);
  if (!dateValid(month + "-01")) throw new InputError("Select a valid month.");
  sql.runSync(
    "INSERT INTO budgets(id,month,category,amount,created,updated) VALUES(?,?,?,?,?,?) ON CONFLICT DO UPDATE SET amount=excluded.amount,updated=excluded.updated",
    randomUUID(),
    month,
    category || null,
    value,
    now,
    now,
  );
}
export function remove(
  sql: SQLiteDatabase,
  table: "ledger" | "budgets" | "categories",
  id: string,
) {
  if (table === "ledger" && linked(sql, id))
    throw new InputError("Undo this payment in Plans first.");
  if (
    table === "categories" &&
    sql.getFirstSync(
      "SELECT 1 FROM ledger WHERE category=? UNION ALL SELECT 1 FROM budgets WHERE category=? UNION ALL SELECT 1 FROM obligations WHERE category=?",
      id,
      id,
      id,
    )
  )
    throw new InputError("This category is still used by a budget or entry.");
  sql.runSync("DELETE FROM " + table + " WHERE id=?", id);
}
export function archive(sql: SQLiteDatabase, id: string, archived: boolean) {
  sql.runSync(
    "UPDATE accounts SET archived=?,updated=? WHERE id=?",
    archived ? 1 : 0,
    Date.now(),
    id,
  );
}
export function checkName(sql: SQLiteDatabase, raw: string, exclude = "") {
  const name = raw.trim();
  if (!name || name.length > 48)
    throw new InputError("Use an account name of 1–48 characters.");
  if (
    sql.getFirstSync(
      "SELECT id FROM accounts WHERE name=? COLLATE NOCASE AND id<>?",
      name,
      exclude,
    )
  )
    throw new InputError(
      "That account name is already in use. Check archived accounts too.",
    );
  return name;
}
export function renameAccount(sql: SQLiteDatabase, id: string, raw: string) {
  const name = checkName(sql, raw, id);
  sql.runSync(
    "UPDATE accounts SET name=?,updated=? WHERE id=?",
    name,
    Date.now(),
    id,
  );
}

export function linked(sql: SQLiteDatabase, id: string) {
  return sql.getFirstSync("SELECT 1 FROM payments WHERE ledger_id=?", id);
}
