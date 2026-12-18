import type { SQLiteDatabase } from "expo-sqlite";
import { weekStart, type Appearance } from "./appearance";
import { shift } from "./ledger";
import { endOfMonth, plus, days } from "./planning";

export function monthlyActivity(
  sql: SQLiteDatabase,
  month: string,
  today: string,
  first: Appearance["first_day"],
) {
  const start = month + "-01",
    end = endOfMonth(month),
    prev = shift(month, -1);
  const rows = sql.getAllSync<{ day: string; gross: string; refund: string }>(
    `SELECT day, CAST(SUM(CASE WHEN kind='Expense' THEN amount ELSE 0 END) AS TEXT) gross,
  CAST(SUM(CASE WHEN kind='Refund' THEN amount ELSE 0 END) AS TEXT) refund
  FROM ledger WHERE day BETWEEN ? AND ? AND kind IN ('Expense','Refund') GROUP BY day ORDER BY day`,
    prev + "-01",
    end,
  );
  const map = new Map(rows.map((r) => [r.day, r]));
  const offset = days(weekStart(start, first), start);
  let peak = 0n,
    streak = 0,
    free = 0,
    net = 0n,
    previous = 0n;
  const cells = Array.from({ length: days(start, end) + 1 }, (_, i) => {
    const day = plus(start, i),
      r = map.get(day),
      gross = BigInt(r?.gross ?? 0),
      refund = BigInt(r?.refund ?? 0);
    if (gross > peak) peak = gross;
    if (day <= today) {
      net += gross - refund;
      if (gross === 0n) {
        streak++;
        free++;
      } else streak = 0;
    }
    return { day, gross, refund, slot: offset + i };
  });
  const elapsed = cells.filter((d) => d.day <= today).length;
  const cutoff =
    month === today.slice(0, 7) ? prev + today.slice(7) : endOfMonth(prev);
  for (const r of rows)
    if (r.day <= cutoff) previous += BigInt(r.gross) - BigInt(r.refund);
  const hasData = cells.some((d) => d.day <= today && (d.gross || d.refund));
  const change =
    previous > 0n && hasData ? ((net - previous) * 100n) / previous : null;
  return {
    cells: cells.map((d) => ({
      ...d,
      intensity: peak ? Number((d.gross * 10000n) / peak) / 10000 : 0,
    })),
    peak,
    free,
    streak,
    elapsed,
    net,
    change,
    hasData,
  };
}
export type Activity = ReturnType<typeof monthlyActivity>;
