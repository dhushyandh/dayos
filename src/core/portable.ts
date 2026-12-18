import type { SQLiteDatabase as DB } from "expo-sqlite";
import { migrations } from "./migrations";
import { appearance } from "./appearance";
import { setup } from "./schema";
import { decimal, dateValid } from "./ledger";
import { validate, events } from "./calendar";
import { seal, unseal, maxBytes } from "./vault";
import { appearances } from "./habits";
import { preferences } from "./focus";

const schema = 9;
// Names come exclusively from shipped DDL. Never execute SQL or identifiers from an archive.
const tables = migrations
  .slice(0, schema)
  .flatMap((m) => Array.from(m.matchAll(/CREATE TABLE (\w+)\(/g), (r) => r[1]!))
  .filter((n) => !["device_policy", "backup_history"].includes(n));
type Value = null | string | number;
type Row = Record<string, Value>;
type Snapshot = { schema: number; records: Record<string, Row[]> };
function verify(ok: unknown): asserts ok {
  if (!ok) throw Error("Incompatible or damaged backup");
}
function capture(sql: DB, exportOnly = false): Snapshot {
  const records: Record<string, Row[]> = {};
  // Reject oversized attachments before materializing their content in JS.
  let size = 0;
  if (!exportOnly)
    for (const table of ["note_files", "task_files", "work_files"]) {
      size += sql.getFirstSync<{ bytes: number }>(
        "SELECT coalesce(sum(length(CAST(content AS BLOB))),0) bytes FROM " +
          table,
      )!.bytes;
      if (size > maxBytes)
        throw Error("Attachments exceed the 8 MiB backup limit.");
    }
  size = 0;
  for (const t of tables) {
    if (
      exportOnly &&
      [
        "journal_entries",
        "recent_searches",
        "task_files",
        "work_files",
        "note_files",
      ].includes(t)
    )
      continue;
    const rows: Row[] = [];
    let cursor: number | null = null;
    while (true) {
      const page: Row[] = sql.getAllSync<Row>(
        "SELECT rowid AS _cursor,* FROM " +
          t +
          (cursor === null ? "" : " WHERE rowid>?") +
          " ORDER BY rowid LIMIT 32",
        ...(cursor === null ? [] : [cursor]),
      );
      for (const row of page) {
        cursor = row._cursor as number;
        delete row._cursor;
        size += new TextEncoder().encode(JSON.stringify(row)).length;
        if (size > maxBytes) throw Error("Backup exceeds the 8 MiB limit.");
        rows.push(row);
      }
      if (page.length < 32) break;
    }
    if (t === "profile") for (const row of rows) row.lock = 0;

    records[t] = rows;
  }
  return { schema, records };
}
export function snapshotText(sql: DB) {
  let text = "";
  sql.withTransactionSync(() => {
    text = JSON.stringify(capture(sql));
  });
  return text;
}
export function backup(sql: DB, pass: string) {
  const text = snapshotText(sql);
  const file = seal(text, pass);
  verify(unseal(file, pass) === text);
  return file;
}
function validateRows(sql: DB) {
  verify(!sql.getFirstSync("PRAGMA foreign_key_check"));
  verify(
    sql.getFirstSync<{ quick_check: string }>("PRAGMA quick_check")
      ?.quick_check === "ok",
  );
  const p = sql.getFirstSync<{ modules: string }>("SELECT * FROM profile");
  verify(p);
  setup.parse({ ...p, modules: JSON.parse(p.modules), lock: false });
  appearance(sql);
  verify(
    sql.getFirstSync("SELECT 1 FROM reminder_settings") &&
      sql.getFirstSync("SELECT 1 FROM journal_settings") &&
      sql.getFirstSync("SELECT 1 FROM productivity_settings"),
  );
  verify(appearances.includes(preferences(sql).appearance));
  verify(
    !sql.getFirstSync(
      "SELECT 1 FROM goals g WHERE (SELECT coalesce(sum(amount),0) FROM contributions WHERE goal=g.id) NOT BETWEEN 0 AND g.target",
    ),
  );
  verify(
    !sql.getFirstSync(
      "SELECT 1 FROM focus_sessions WHERE elapsed<0 OR (duration>0 AND elapsed>duration) OR (ended IS NOT NULL AND running IS NOT NULL) OR category NOT IN ('Study','Work') OR mode NOT IN ('Short break','Long break','Pomodoro','Stopwatch','Countdown')",
    ),
  );
  verify(
    !sql.getFirstSync(
      "SELECT 1 FROM habit_rules WHERE mask NOT BETWEEN 0 AND 127 OR target NOT BETWEEN 1 AND 9999",
    ),
  );
  for (const { day } of sql.getAllSync<{ day: string }>(
    "SELECT day FROM ledger UNION SELECT start FROM habits UNION SELECT day FROM habit_rules UNION SELECT day FROM habit_logs UNION SELECT day FROM journal_entries UNION SELECT due FROM goals UNION SELECT anchor FROM obligations UNION SELECT due FROM obligations UNION SELECT due FROM task_details WHERE due<>''",
  ))
    verify(dateValid(day));

  verify(
    !sql.getFirstSync(
      "SELECT 1 FROM entries e LEFT JOIN task_details t ON e.id=t.id LEFT JOIN note_details n ON n.id=e.id WHERE (e.kind='Task')<>(t.id IS NOT NULL) OR (e.kind='Note')<>(n.id IS NOT NULL)",
    ),
  );
  verify(
    !sql.getFirstSync(
      "SELECT 1 FROM accounts JOIN profile ON accounts.profile=profile.id WHERE accounts.currency<>profile.currency",
    ),
  );
  verify(
    !sql.getFirstSync(
      "SELECT 1 FROM projects p LEFT JOIN applications a ON p.id=a.project LEFT JOIN freelance_projects f ON p.id=f.project LEFT JOIN learning_goals g ON p.id=g.project WHERE (a.project IS NOT NULL AND kind<>'Work') OR (f.project IS NOT NULL AND kind<>'Freelance') OR (g.project IS NOT NULL AND kind<>'Education')",
    ),
  );
  for (const e of events(sql, "9999-12-31")) validate(e);
  for (const table of ["work_files", "note_files", "task_files"]) {
    verify(
      !sql.getFirstSync(
        "SELECT 1 FROM " +
          table +
          " WHERE length(content) NOT BETWEEN 1 AND 1400000 OR mime NOT IN ('image/jpeg','image/png','text/plain'" +
          (table === "work_files" ? ",'application/pdf'" : "") +
          ")",
      ),
    );
  }
}
function replace(sql: DB, source: Snapshot, expected?: string) {
  sql.withTransactionSync(() => {
    if (expected !== undefined)
      verify(JSON.stringify(capture(sql)) === expected);
    const lock =
      sql.getFirstSync<{ lock: number }>("SELECT lock FROM profile")?.lock ?? 0;
    const journal =
      sql.getFirstSync<{ locked: number }>(
        "SELECT locked FROM journal_settings",
      )?.locked ?? 0;
    sql.execSync("PRAGMA defer_foreign_keys=ON");
    const triggers = sql.getAllSync<{ name: string; sql: string }>(
      "SELECT name,sql FROM sqlite_master WHERE type='trigger' AND sql IS NOT NULL ORDER BY rowid",
    );
    for (const t of triggers) {
      verify(/^\w+$/.test(t.name));
      sql.execSync("DROP TRIGGER " + t.name);
    }
    for (const t of [...tables].reverse()) sql.execSync("DELETE FROM " + t);
    for (const t of tables) {
      const rows = source.records[t];
      verify(Array.isArray(rows));
      const cols = sql
        .getAllSync<{ name: string }>("PRAGMA table_info(" + t + ")")
        .map((c) => c.name);
      const query =
        "INSERT INTO " + t + " VALUES(" + cols.map(() => "?").join(",") + ")";
      for (const row of rows) {
        verify(row && Object.keys(row).length === cols.length);
        const values = cols.map((k) => row[k]);
        verify(
          values.every(
            (v) =>
              v === null || typeof v === "string" || Number.isSafeInteger(v),
          ),
        );
        sql.runSync(query, ...(values as Value[]));
      }
    }
    for (const t of triggers) sql.execSync(t.sql);
    sql.execSync("INSERT INTO entry_search(entry_search) VALUES('rebuild')");
    validateRows(sql);
    verify(JSON.stringify(capture(sql)) === JSON.stringify(source));
    sql.runSync("UPDATE profile SET lock=?", lock);
    if (journal)
      sql.execSync(
        "UPDATE journal_settings SET locked=1;DELETE FROM recent_searches",
      );
  });
}
export function stage(file: string, pass: string, temporary: DB) {
  const parsed = JSON.parse(unseal(file, pass)) as Snapshot;
  verify(
    parsed.schema === schema &&
      migrations.length >= schema &&
      parsed.records &&
      Object.keys(parsed.records).length === tables.length,
  );
  temporary.execSync("PRAGMA foreign_keys=ON;PRAGMA temp_store=MEMORY");
  for (const migration of migrations) temporary.execSync(migration);
  replace(temporary, parsed);
  return {
    count: Object.values(parsed.records).reduce((n, r) => n + r.length, 0),
    apply(sql: DB, safety?: { file: string; pass: string }) {
      const occupied = !!sql.getFirstSync("SELECT 1 FROM profile");
      if (occupied) verify(safety);
      const expected = safety ? unseal(safety.file, safety.pass) : undefined;
      replace(sql, parsed, expected);
    },
  };
}
function cell(v: string) {
  const escaped = /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(v) ? "'" + v : v;
  return '"' + escaped.replace(/"/g, '""') + '"';
}
export function csv(sql: DB) {
  const rows = sql.getAllSync<{
    day: string;
    time: string;
    kind: string;
    account: string;
    destination: string;
    category: string;
    amount: number;
    currency: string;
    description: string;
    tags: string;
    method: string;
  }>(
    "SELECT l.day,l.time,l.kind,l.amount,l.method,l.description,l.tags,a.currency,a.name account,coalesce(b.name,'') destination,coalesce(c.name,'') category FROM ledger l JOIN accounts a ON a.id=l.account LEFT JOIN accounts b ON b.id=l.destination LEFT JOIN categories c ON c.id=l.category ORDER BY day,time,l.rowid",
  );
  return [
    "Date,Time,Type,Account,Destination,Category,Amount,Currency,Method,Description,Tags",
    ...rows.map((r) =>
      [
        cell(r.day),
        cell(r.time),
        cell(r.kind),
        cell(r.account),
        cell(r.destination),
        cell(r.category),
        decimal(r.amount),
        cell(r.currency),
        cell(r.method),
        cell(r.description),
        cell(r.tags),
      ].join(","),
    ),
  ].join("\r\n");
}
export function jsonExport(sql: DB) {
  let result = "";
  sql.withTransactionSync(() => {
    result = JSON.stringify(capture(sql, true));
  });
  return result;
}
