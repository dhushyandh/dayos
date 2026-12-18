import type { SQLiteDatabase as DB } from "expo-sqlite";
import { protectedJournal } from "./notes";
import type { Transaction } from "./ledger";
const sources = {
  Client:
    "SELECT id,name,business||' '||phone||' '||email||' '||notes||' '||status FROM clients",
  Freelance:
    "SELECT p.id,p.name,c.name||' '||c.business||' '||p.description||' '||f.terms FROM freelance_projects f JOIN projects p ON p.id=f.project JOIN clients c ON c.id=f.client",
  Application:
    "SELECT project,company||' · '||role,stage||' '||notes||' '||contact||' '||p.description FROM applications a JOIN projects p ON p.id=a.project",
  Learning:
    "SELECT project,p.name,skill||' '||roadmap||' '||topics||' '||ifnull((SELECT group_concat(title,' ') FROM learning_resources WHERE project=g.project),'') FROM learning_goals g JOIN projects p ON p.id=g.project",
  Habits: "SELECT id,name,description||' '||frequency||' '||status FROM habits",
  Focus:
    "SELECT f.id,f.category||' · '||f.mode,ifnull(e.body,'')||' '||ifnull(p.name,'') FROM focus_sessions f LEFT JOIN entries e ON f.task=e.id LEFT JOIN projects p ON f.project=p.id",
  Note: "SELECT id,coalesce(nullif(title,''),nullif(substr(body,1,70),''),'Untitled note'),body||' '||folder||' '||tags||' '||ifnull((SELECT group_concat(name,' ') FROM note_files WHERE note=n.id),'') FROM notebook n WHERE trashed IS NULL",
  Task: "SELECT e.id,e.body,d.description||' '||d.due||' '||ifnull((SELECT group_concat(label,' ') FROM task_labels WHERE task=e.id),'')||' '||ifnull((SELECT group_concat(title,' ') FROM subtasks WHERE task=e.id),'') FROM entries e JOIN task_details d ON e.id=d.id",
  Project: "SELECT id,name,kind||' '||description||' '||status FROM projects",
  Event:
    "SELECT id,title,category||' '||start||' '||location||' '||description FROM events",
  Account: "SELECT id,name,kind||' '||currency FROM accounts",
  Transaction:
    "SELECT l.id,coalesce(nullif(l.description,''),l.kind),l.kind||' '||l.tags||' '||l.day||' '||a.name||' '||ifnull(c.name,'')||' '||printf('%.2f',l.amount/100.0) FROM ledger l JOIN accounts a ON a.id=l.account LEFT JOIN categories c ON l.category=c.id",
  Reminder: `SELECT j.id,j.kind||' · '||j.day,coalesce(e.body,v.title,o.name,g.name,h.name,'')||' '||j.state FROM notification_jobs j LEFT JOIN entries e ON j.record=e.id AND e.kind='Task' LEFT JOIN events v ON j.record=v.id LEFT JOIN obligations o ON j.record=o.id LEFT JOIN goals g ON j.record=g.id LEFT JOIN habits h ON j.record=h.id WHERE j.state IN ('Scheduled','Pending')`,
  Journal:
    "SELECT id,day,mood||' '||highlights||' '||gratitude||' '||achievements||' '||reflection FROM journal_entries",
};
export type Group = keyof typeof sources;
export type Hit = { id: string; kind: Group; title: string; detail: string };
export function categories(sql: DB) {
  const locked = protectedJournal(sql);
  return (Object.keys(sources) as Group[]).filter(
    (k) => k !== "Journal" || !locked,
  );
}
export function search(sql: DB, text: string, filter?: Group, limit = 15) {
  const term = text.trim().slice(0, 100);
  if (!term) return [];
  const tokens = term
    .match(/[a-zA-Z0-9\u00C0-\u02AF\u0370-\u1FFF\u3040-\u9FFF]+/g)
    ?.slice(0, 8);
  const match = tokens?.map((w) => '"' + w + '"*').join(" AND ");
  return categories(sql)
    .filter((k) => !filter || k === filter)
    .flatMap((kind) => {
      const indexed = match && (kind === "Task" || kind === "Note");
      return sql.getAllSync<Hit>(
        `WITH records(id,title,detail) AS (${sources[kind]})
SELECT ? kind,id,title,trim(detail) detail FROM records WHERE instr(lower(title||' '||detail),lower(?))>0
${indexed ? "OR id IN (SELECT e.id FROM entries e JOIN entry_search s ON s.rowid=e.rowid WHERE entry_search MATCH ?)" : ""}
ORDER BY title COLLATE NOCASE LIMIT ?`,
        kind,
        term,
        ...(indexed ? [match!] : []),
        limit,
      );
    });
}
export function recent(sql: DB) {
  return sql
    .getAllSync<{ term: string }>(
      "SELECT term FROM recent_searches ORDER BY updated DESC LIMIT 8",
    )
    .map((x) => x.term);
}
export function remember(sql: DB, text: string) {
  const term = text.trim().slice(0, 100);
  if (!term || protectedJournal(sql)) return;
  sql.withTransactionSync(() => {
    sql.runSync(
      "INSERT OR REPLACE INTO recent_searches VALUES(?,?)",
      term,
      Date.now(),
    );
    sql.runSync(
      "DELETE FROM recent_searches WHERE rowid NOT IN (SELECT rowid FROM recent_searches ORDER BY updated DESC,rowid DESC LIMIT 8)",
    );
  });
}
export function transaction(sql: DB, id: string) {
  return sql.getFirstSync<Transaction>(
    "SELECT l.*,a.name source,b.name target,c.name label FROM ledger l JOIN accounts a ON l.account=a.id LEFT JOIN accounts b ON l.destination=b.id LEFT JOIN categories c ON l.category=c.id WHERE l.id=?",
    id,
  );
}

export function clearRecent(sql: DB) {
  sql.runSync("DELETE FROM recent_searches");
}

export function suggestions(sql: DB) {
  return sql
    .getAllSync<{ value: string }>(
      `SELECT DISTINCT value FROM (
SELECT folder value FROM note_details WHERE trashed IS NULL AND folder<>''
UNION ALL SELECT category FROM events
UNION ALL SELECT kind FROM ledger
UNION ALL SELECT label FROM task_labels
UNION ALL SELECT kind FROM projects
UNION ALL SELECT kind FROM accounts
) LIMIT 6`,
    )
    .map((r) => r.value);
}
