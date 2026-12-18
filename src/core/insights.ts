import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import {
  allocation,
  amount,
  dateValid,
  InputError,
  report,
  saveBudget,
  shift,
  decimal,
  Budget,
} from "./ledger";
import { days, plus, endOfMonth } from "./planning";
export const thresholds = [50, 80, 100] as const;
export function enabled(mask: number, index: number) {
  return Boolean(mask & (1 << index));
}
type Window = Budget & {
  starts: string | null;
  ends: string | null;
  month: string;
  alerts: number;
};
export function spend(
  sql: DB,
  start: string,
  end: string,
  category?: string | null,
) {
  const args = [start, end];
  if (category) args.push(category);
  return BigInt(
    sql.getFirstSync<{ total: string }>(
      `SELECT CAST(coalesce(sum(CASE WHEN kind='Refund' THEN -amount ELSE amount END),0) AS TEXT) total FROM ledger WHERE kind IN ('Expense','Refund') AND day BETWEEN ? AND ? ${category ? "AND category=?" : ""}`,
      ...args,
    )!.total,
  );
}
export function windows(sql: DB, month: string, today: string) {
  const rows = sql.getAllSync<Window>(
    `SELECT b.*,c.name label FROM budgets b LEFT JOIN categories c ON c.id=b.category WHERE (starts IS NULL AND month=?) OR (starts<=? AND ends>=?) ORDER BY starts,label`,
    month,
    endOfMonth(month),
    month + "-01",
  );
  return rows.map((b) => {
    const from = b.starts ?? month + "-01",
      to = b.ends ?? endOfMonth(month),
      length = days(from, to) + 1;
    const used = spend(sql, from, to, b.category);
    const prev = shift(month, -1);
    const prior = b.starts
      ? spend(sql, plus(from, -length), plus(from, -1), b.category)
      : spend(sql, prev + "-01", endOfMonth(prev), b.category);
    return {
      ...b,
      from,
      to,
      used,
      ...allocation(used, b.amount),
      change: used - prior,
      daysLeft: Math.max(0, Math.min(length, days(today, to) + 1)),
    };
  });
}
export function saveWindow(
  sql: DB,
  from: string,
  to: string,
  category: string,
  raw: string,
) {
  if (!dateValid(from) || !dateValid(to) || from > to)
    throw new InputError("Use a valid start and end date in order.");
  const now = Date.now();
  sql.runSync(
    `INSERT INTO budgets(id,month,category,amount,created,updated,starts,ends) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET amount=excluded.amount,updated=excluded.updated`,
    randomUUID(),
    from.slice(0, 7),
    category || null,
    amount(raw),
    now,
    now,
    from,
    to,
  );
}
export function rollover(sql: DB, id: string, month: string) {
  const b = report(sql, month).budgets.find((x) => x.id === id);
  if (!b) throw new InputError("Choose an existing monthly limit.");
  const next = shift(month, 1);
  if (report(sql, next).budgets.some((x) => x.category === b.category))
    throw new InputError("Next month already has a budget for this scope.");
  const total = BigInt(b.amount) + (b.remaining > 0n ? b.remaining : 0n);
  saveBudget(sql, next, b.category ?? "", decimal(total));
}
export function switchAlert(sql: DB, id: string, index: number) {
  const bit = 1 << index;
  sql.runSync(
    "UPDATE budgets SET alerts=(alerts | ?) - (alerts & ?),updated=? WHERE id=?",
    bit,
    bit,
    Date.now(),
    id,
  );
}
export function crossings(sql: DB, today: string) {
  const pending: { id: string; threshold: number }[] = [];
  for (const b of windows(sql, today.slice(0, 7), today)) {
    if (!b.alerts || today < b.from || today > b.to) continue;
    thresholds.forEach((threshold, i) => {
      if (
        enabled(b.alerts, i) &&
        b.percent >= BigInt(threshold) &&
        !sql.getFirstSync(
          "SELECT 1 FROM budget_notices WHERE budget=? AND threshold=?",
          b.id,
          threshold,
        )
      )
        pending.push({ id: b.id, threshold });
    });
  }
  return pending;
}
export function analytics(sql: DB, month: string, today: string) {
  const current = report(sql, month),
    previous = report(sql, shift(month, -1));
  const end = endOfMonth(month),
    start = month + "-01",
    count = days(start, end) + 1;
  const elapsed =
    today < start ? 0 : today > end ? count : days(start, today) + 1;
  const series = sql.getAllSync<{ day: string; total: string }>(
    `SELECT day,CAST(sum(CASE WHEN kind='Refund' THEN -amount ELSE amount END) AS TEXT) total FROM ledger WHERE kind IN ('Expense','Refund') AND day BETWEEN ? AND ? GROUP BY day ORDER BY day`,
    start,
    end,
  );
  const points = Array.from({ length: count }, (_, i) => {
    const day = plus(start, i);
    return {
      day,
      value: BigInt(series.find((r) => r.day === day)?.total ?? 0),
    };
  });
  const peak = points.reduce((m, p) => (p.value > m ? p.value : m), 0n);
  return {
    spent: current.spent,
    previous: previous.spent,
    net: current.net,
    rate: current.income > 0n ? (current.net * 100n) / current.income : null,
    average: elapsed
      ? spend(sql, start, today > end ? end : today) / BigInt(elapsed)
      : null,
    points: points.map((p) => ({
      ...p,
      height: peak && p.value > 0n ? Number((p.value * 80n) / peak) : 0,
    })),
  };
}
