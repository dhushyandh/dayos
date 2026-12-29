import { lines, toggleLine } from "./markdown";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { InputError, dateValid } from "./ledger";
import { plus, endOfMonth } from "./planning";

export type Note = {
  id: string;
  day: string;
  created: number;
  updated: number;
  title: string;
  body: string;
  folder: string;
  tags: string;
  pinned: number;
  favourite: number;
  archived: number;
  trashed: number | null;
};
export function newNote(day: string): Note {
  return {
    id: randomUUID(),
    day,
    created: 0,
    updated: 0,
    title: "",
    body: "",
    folder: "",
    tags: "",
    pinned: 0,
    favourite: 0,
    archived: 0,
    trashed: null,
  };
}
export function readNote(sql: DB, id: string) {
  return sql.getFirstSync<Note>("SELECT * FROM notebook WHERE id=?", id);
}
export function tagsOf(tags: string) {
  return [
    ...new Set(
      tags
        .split(",")
        .map((t) => t.trim().replace(/^#+/, "").trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}
const changed = () =>
  new InputError("This entry changed elsewhere. Reopen it before editing.");
export function saveNote(sql: DB, profile: string, d: Note): Note {
  if (d.trashed !== null) throw new InputError("Restore the note first.");
  if (!d.updated && !d.title.trim() && !d.body.trim()) return d;
  const now = Math.max(Date.now(), d.updated + 1),
    body = d.body.trim() ? d.body : d.title.trim() || "Untitled note";
  const clean = {
    ...d,
    created: d.created || now,
    updated: now,
    folder: d.folder.trim(),
    tags: tagsOf(d.tags).join(", "),
  };
  sql.withTransactionSync(() => {
    if (!d.updated)
      sql.runSync(
        "INSERT INTO entries VALUES(?,?,?,?,'Note',?,?,0)",
        d.id,
        now,
        now,
        profile,
        body,
        d.day,
      );
    else {
      const previous = sql.getFirstSync<{ body: string }>(
        "SELECT body FROM entries WHERE id=? AND profile=? AND kind='Note' AND updated=?",
        d.id,
        profile,
        d.updated,
      );
      if (!previous) throw changed();
      // Only body changes need to run the FTS update trigger.
      if (previous.body !== body)
        sql.runSync(
          "UPDATE entries SET body=?,updated=? WHERE id=?",
          body,
          now,
          d.id,
        );
      else sql.runSync("UPDATE entries SET updated=? WHERE id=?", now, d.id);
    }
    if (
      !sql.runSync(
        "UPDATE note_details SET title=?,folder=?,tags=?,pinned=?,favourite=?,archived=?,empty_body=? WHERE id=? AND trashed IS NULL",
        d.title,
        clean.folder,
        clean.tags,
        d.pinned,
        d.favourite,
        d.archived,
        +!d.body.trim(),
        d.id,
      ).changes
    )
      throw changed();
  });
  return clean;
}
// The notebook list only contains a short excerpt. Always edit the complete note.
export function changePreview(
  sql: DB,
  profile: string,
  preview: Pick<Note, "id" | "updated">,
  action: "pin" | number,
) {
  const current = readNote(sql, preview.id);
  if (!current || current.updated !== preview.updated) throw changed();
  if (action === "pin")
    return saveNote(sql, profile, { ...current, pinned: +!current.pinned });
  if (lines(current.body)[action]?.type !== "check") throw changed();
  return saveNote(sql, profile, {
    ...current,
    body: toggleLine(current.body, action),
  });
}
export function moveNote(
  sql: DB,
  n: Note,
  op: "Trash" | "Restore" | "Archive" | "Unarchive",
) {
  const stamp = Math.max(Date.now(), n.updated + 1);
  sql.withTransactionSync(() => {
    if (
      !sql.runSync(
        "UPDATE entries SET updated=? WHERE id=? AND kind='Note' AND updated=?",
        stamp,
        n.id,
        n.updated,
      ).changes
    )
      throw changed();
    if (op === "Trash" || op === "Restore")
      sql.runSync(
        "UPDATE note_details SET trashed=? WHERE id=?",
        op === "Trash" ? stamp : null,
        n.id,
      );
    else
      sql.runSync(
        "UPDATE note_details SET archived=? WHERE id=?",
        +(op === "Archive"),
        n.id,
      );
  });
}
export const shelves = [
  "All",
  "Pinned",
  "Favourites",
  "Archive",
  "Trash",
] as const;
export type Shelf = (typeof shelves)[number];
export function notebook(
  sql: DB,
  shelf: Shelf,
  query = "",
  folder = "",
  tag = "",
  created = false,
  limit = 40,
) {
  const where = [
    shelf === "Trash"
      ? "trashed IS NOT NULL"
      : shelf === "Archive"
        ? "trashed IS NULL AND archived=1"
        : "trashed IS NULL AND archived=0",
  ];
  const args: string[] = [];
  if (shelf === "Pinned") where.push("pinned=1");
  if (shelf === "Favourites") where.push("favourite=1");
  if (folder) {
    where.push("folder=? COLLATE NOCASE");
    args.push(folder);
  }
  if (tag) {
    where.push("instr(', '||tags||', ',?)>0");
    args.push(", " + tag + ", ");
  }
  if (query.trim()) {
    where.push(
      "instr(lower(title||' '||body||' '||folder||' '||tags),lower(?))>0",
    );
    args.push(query.trim());
  }
  return sql.getAllSync<Note>(
    `SELECT id,title,day,created,updated,substr(body,1,180) body,folder,tags,pinned,favourite,archived,trashed FROM notebook WHERE ${where.join(" AND ")} ORDER BY pinned DESC,${created ? "created" : "updated"} DESC,id LIMIT ?`,
    ...args,
    limit,
  );
}
export function organise(sql: DB) {
  const rows = sql.getAllSync<{ folder: string; tags: string }>(
    "SELECT DISTINCT folder,tags FROM note_details WHERE trashed IS NULL AND archived=0",
  );
  return {
    folders: [...new Set(rows.map((r) => r.folder).filter(Boolean))].sort(),
    tags: [...new Set(rows.flatMap((r) => tagsOf(r.tags)))].sort(),
  };
}
export function references(sql: DB, id: string, owner: "task" | "project") {
  const source =
    owner === "task"
      ? "SELECT id,body title FROM entries WHERE kind='Task'"
      : "SELECT id,name title FROM projects";
  return sql.getAllSync<{ id: string; title: string; linked: number }>(
    `SELECT r.*,EXISTS(SELECT 1 FROM ${owner}_notes WHERE note=? AND ${owner}=r.id) linked FROM (${source}) r ORDER BY linked DESC,title`,
    id,
  );
}
export function toggleReference(
  sql: DB,
  id: string,
  owner: "task" | "project",
  record: string,
) {
  sql.withTransactionSync(() => {
    if (
      !sql.getFirstSync(
        "SELECT 1 FROM note_details WHERE id=? AND trashed IS NULL",
        id,
      )
    )
      throw changed();
    if (
      !sql.runSync(
        `DELETE FROM ${owner}_notes WHERE note=? AND ${owner}=?`,
        id,
        record,
      ).changes
    )
      sql.runSync(
        `INSERT INTO ${owner}_notes(${owner},note) VALUES(?,?)`,
        record,
        id,
      );
    if (owner === "task")
      sql.runSync("UPDATE task_details SET pristine=0 WHERE id=?", record);
  });
}
export function attachNote(
  sql: DB,
  id: string,
  name: string,
  mime: string,
  content: string,
) {
  if (
    !content ||
    content.length > 1400000 ||
    !["image/jpeg", "image/png", "text/plain"].includes(mime)
  )
    throw new InputError("Invalid attachment.");
  if (
    !sql.runSync(
      "INSERT INTO note_files SELECT ?,id,?,?,?,? FROM note_details WHERE id=? AND trashed IS NULL",
      randomUUID(),
      name,
      mime,
      content,
      Date.now(),
      id,
    ).changes
  )
    throw changed();
}
export const moods = ["Great", "Good", "Okay", "Low", "Difficult"] as const;
export const prompts = {
  reflection: "How did your day go?",
  highlights: "What stood out?",
  gratitude: "Gratitude",
  achievements: "Achievements",
};
export type Journal = {
  id: string;
  day: string;
  updated: number;
  mood: string;
  highlights: string;
  gratitude: string;
  achievements: string;
  reflection: string;
};
export function journal(sql: DB, day: string): Journal {
  return (
    sql.getFirstSync<Journal>(
      "SELECT * FROM journal_entries WHERE day=?",
      day,
    ) ?? {
      id: randomUUID(),
      day,
      updated: 0,
      mood: "",
      highlights: "",
      gratitude: "",
      achievements: "",
      reflection: "",
    }
  );
}
export function saveJournal(sql: DB, d: Journal) {
  if (!dateValid(d.day) || (d.mood && !moods.some((m) => m === d.mood)))
    throw new InputError("Check the journal date and mood.");
  const now = Math.max(d.updated + 1, Date.now());
  const args = [
    d.mood,
    d.highlights,
    d.gratitude,
    d.achievements,
    d.reflection,
    now,
  ];
  if (!d.updated)
    sql.runSync(
      "INSERT INTO journal_entries VALUES(?,?,?,?,?,?,?,?,?)",
      d.id,
      d.day,
      ...args,
      now,
    );
  else if (
    !sql.runSync(
      "UPDATE journal_entries SET mood=?,highlights=?,gratitude=?,achievements=?,reflection=?,updated=? WHERE day=? AND id=? AND updated=?",
      ...args,
      d.day,
      d.id,
      d.updated,
    ).changes
  )
    throw changed();
  return { ...d, updated: now };
}
export function protectedJournal(sql: DB) {
  return !!sql.getFirstSync<{ locked: number }>(
    "SELECT locked FROM journal_settings",
  )?.locked;
}
export function journalLock(sql: DB, lock: boolean) {
  sql.withTransactionSync(() => {
    sql.runSync("UPDATE journal_settings SET locked=?", +lock);
    if (lock) sql.runSync("DELETE FROM recent_searches");
  });
}
export function review(
  sql: DB,
  day: string,
  weekly: boolean,
  term = "",
  mood = "",
) {
  const month = day.slice(0, 7),
    from = weekly
      ? plus(day, -((new Date(day + "T12:00Z").getUTCDay() + 6) % 7))
      : month + "-01",
    to = weekly ? plus(from, 6) : endOfMonth(month);
  const rows = sql.getAllSync<Journal>(
    "SELECT * FROM journal_entries WHERE day BETWEEN ? AND ? AND (?='' OR mood=?) AND instr(lower(highlights||' '||gratitude||' '||achievements||' '||reflection),lower(?))>0 ORDER BY day DESC",
    from,
    to,
    mood,
    mood,
    term.trim(),
  );
  const counts = moods
    .map((m) => ({ m, count: rows.filter((r) => r.mood === m).length }))
    .filter((x) => x.count);
  return { rows, counts, from, to };
}

// Restrict list reads before crossing the native bridge. Editors may link archived notes.
export function noteLabels(
  sql: DB,
  scope?:
    { day: string; profile: string } | { project: string } | { task: string },
) {
  // Drive the join from entry_date or a link table even without SQLite statistics.
  let source = "notebook n";
  let filter = "n.trashed IS NULL";
  const args: string[] = [];
  if (scope && "day" in scope) {
    source = "entries e CROSS JOIN notebook n ON n.id=e.id";
    filter += " AND n.archived=0 AND e.profile=? AND e.day=? AND e.kind='Note'";
    args.push(scope.profile, scope.day);
  } else if (scope) {
    const owner = "task" in scope ? "task" : "project";
    source = owner + "_notes l CROSS JOIN notebook n ON n.id=l.note";
    filter += " AND l." + owner + "=?";
    args.push("task" in scope ? scope.task : scope.project);
  }
  return sql.getAllSync<{ id: string; body: string }>(
    `SELECT n.id,substr(coalesce(nullif(n.title,''),n.body),1,280) body
     FROM ${source} WHERE ${filter} ORDER BY n.pinned DESC,n.updated DESC`,
    ...args,
  );
}
