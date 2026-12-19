import { localDay } from "./session";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { dateValid, InputError } from "./ledger";
import { days, nextDue, plus } from "./planning";

export const levels = ["Low", "Normal", "High", "Urgent"] as const;
export const phases = ["Inbox", "To do", "In progress", "Cancelled"] as const;
export const rules = [
  "Never",
  "Daily",
  "Weekdays",
  "Weekly",
  "Monthly",
  "Yearly",
] as const;
export const kinds = ["Personal", "Freelance", "Education", "Work"] as const;
export const stages = ["Active", "On hold", "Finished"] as const;
export const colours = ["Clay", "Sage", "Sky", "Lavender"] as const;
export const icons = ["Folder", "Book", "Briefcase", "Home"] as const;
export const views = [
  "Today",
  "Upcoming",
  "Overdue",
  "Inbox",
  "All",
  "Completed",
  "Cancelled",
] as const;
export type Scope = (typeof views)[number];
export type ProjectDraft = {
  name: string;
  description: string;
  priority: (typeof levels)[number];
  kind: (typeof kinds)[number];
  deadline: string;
  status: (typeof stages)[number];
  colour: (typeof colours)[number];
  icon: (typeof icons)[number];
  notes: string[];
  transactions: string[];
};
export type Project = Omit<ProjectDraft, "notes" | "transactions"> & {
  id: string;
  total: number;
  finished: number;
};
export type Step = { id: string; title: string; done: boolean };
export type Draft = {
  title: string;
  description: string;
  priority: (typeof levels)[number];
  status: (typeof phases)[number];
  start: string;
  due: string;
  minutes: string;
  project: string;
  repeat: (typeof rules)[number];
  remind: string;
  labels: string;
  steps: Step[];
  notes: string[];
};
export type Task = Omit<Draft, "minutes" | "steps" | "notes" | "project"> & {
  id: string;
  profile: string;
  done: number;
  minutes: number;
  project: string | null;
  projectName: string | null;
  position: number;
  completed: number | null;
  anchor: string;
  checks: number;
  checked: number;
  pristine: number;
  predecessor: string | null;
  created: number;
};
export function blank(day: string, project = ""): Draft {
  return {
    title: "",
    description: "",
    priority: "Normal",
    status: day ? "To do" : "Inbox",
    start: "",
    due: day,
    minutes: "",
    project,
    repeat: "Never",
    remind: "",
    labels: "",
    steps: [],
    notes: [],
  };
}
function valid(day: string) {
  return !day || (dateValid(day) && day >= "1900-01-01" && day <= "2199-12-31");
}
const query = `SELECT d.*,d.repeat_rule AS repeat,e.profile,e.created,e.body title,e.done,p.name projectName,
 coalesce((SELECT group_concat(label,', ') FROM task_labels WHERE task=d.id),'') labels,
 (SELECT count(*) FROM subtasks WHERE task=d.id) checks,(SELECT count(*) FROM subtasks WHERE task=d.id AND done=1) checked
 FROM task_details d JOIN entries e ON e.id=d.id LEFT JOIN projects p ON p.id=d.project`;
export function task(sql: DB, id: string) {
  const item = sql.getFirstSync<Task>(query + " WHERE d.id=?", id);
  if (!item) throw new InputError("Task unavailable.");
  return item;
}
export function readDraft(sql: DB, t: Task): Draft {
  const steps = sql
    .getAllSync<{ id: string; title: string; done: number }>(
      "SELECT id,title,done FROM subtasks WHERE task=? ORDER BY position",
      t.id,
    )
    .map((s) => ({ ...s, done: !!s.done }));
  const notes = sql
    .getAllSync<{ note: string }>(
      "SELECT note FROM task_notes WHERE task=?",
      t.id,
    )
    .map((n) => n.note);
  return {
    ...t,
    project: t.project ?? "",
    minutes: t.minutes ? String(t.minutes) : "",
    steps,
    notes,
  };
}
export function projects(sql: DB) {
  return sql.getAllSync<Project>(
    `SELECT p.*,count(d.id) total,coalesce(sum(e.done),0) finished FROM projects p LEFT JOIN task_details d ON d.project=p.id AND d.status<>'Cancelled' LEFT JOIN entries e ON e.id=d.id GROUP BY p.id ORDER BY p.status,p.deadline='',p.deadline,p.name`,
  );
}
export function projectDraft(sql: DB, p: Project): ProjectDraft {
  return {
    ...p,
    notes: sql
      .getAllSync<{ note: string }>(
        "SELECT note FROM project_notes WHERE project=?",
        p.id,
      )
      .map((x) => x.note),
    transactions: sql
      .getAllSync<{ entry: string }>(
        "SELECT entry FROM project_ledger WHERE project=?",
        p.id,
      )
      .map((x) => x.entry),
  };
}
function linkNotes(
  sql: DB,
  owner: "task" | "project",
  id: string,
  notes: string[],
) {
  sql.runSync("DELETE FROM " + owner + "_notes WHERE " + owner + "=?", id);
  for (const note of new Set(notes)) {
    if (
      !sql.getFirstSync(
        "SELECT id FROM entries WHERE kind='Note' AND id=?",
        note,
      )
    )
      throw new InputError("Choose an existing note.");
    sql.runSync("INSERT INTO " + owner + "_notes VALUES(?,?)", id, note);
  }
}
export function saveProject(
  sql: DB,
  d: ProjectDraft,
  id?: string,
  extend?: (key: string) => void,
) {
  const key = id ?? randomUUID(),
    name = d.name.trim(),
    now = Date.now();
  if (!name || name.length > 80)
    throw new InputError("Enter a project name of 1–80 characters.");
  if (!valid(d.deadline))
    throw new InputError("Use DD-MM-YYYY for the deadline.");
  if (
    sql.getFirstSync(
      "SELECT id FROM projects WHERE name=? AND id<>?",
      name,
      key,
    )
  )
    throw new InputError("That project name is already in use.");
  sql.withTransactionSync(() => {
    sql.runSync(
      `INSERT INTO projects(id,name,description,kind,deadline,priority,colour,icon,status,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,kind=excluded.kind,deadline=excluded.deadline,priority=excluded.priority,colour=excluded.colour,icon=excluded.icon,status=excluded.status,updated=excluded.updated`,
      key,
      name,
      d.description.trim(),
      d.kind,
      d.deadline,
      d.priority,
      d.colour,
      d.icon,
      d.status,
      now,
      now,
    );
    linkNotes(sql, "project", key, d.notes);
    const existing = sql.getAllSync<{ entry: string }>(
      "SELECT entry FROM project_ledger WHERE project=?",
      key,
    );
    for (const { entry } of existing)
      if (!d.transactions.includes(entry))
        sql.runSync(
          "DELETE FROM project_ledger WHERE project=? AND entry=?",
          key,
          entry,
        );
    const linked = new Set(existing.map((r) => r.entry));
    for (const tx of new Set(d.transactions))
      if (!linked.has(tx))
        sql.runSync("INSERT INTO project_ledger VALUES(?,?)", key, tx);
    extend?.(key);
  });
  return key;
}
export function following(day: string, rule: Draft["repeat"], anchor: string) {
  if (rule === "Never") return "";
  if (rule === "Daily") return plus(day, 1);
  if (rule === "Weekdays") {
    const dow = new Date(day + "T00:00:00Z").getUTCDay();
    return plus(day, dow === 5 ? 3 : dow === 6 ? 2 : 1);
  }
  return nextDue(day, rule, anchor)!;
}
// Completion consumes missed slots without manufacturing history.
export function nextOccurrence(
  t: Pick<Task, "due" | "repeat" | "anchor">,
  today: string,
) {
  const { repeat, due, anchor } = t;
  if (repeat === "Never") return "";
  const base = due > today ? due : today;
  if (repeat === "Weekly")
    return plus(due, 7 * (Math.floor(days(due, base) / 7) + 1));
  if (repeat === "Daily" || repeat === "Weekdays")
    return following(base, repeat, anchor);
  let next = following(due, repeat, anchor);
  while (next <= today) next = following(next, repeat, anchor);
  return next;
}

// UI scheduling uses local wall time. Reject DST gaps instead of silently
// delivering an hour later. Old records remain editable after an alert fires.
function futureTime(day: string, time: string, now: number) {
  const at = new Date(day + "T" + time + ":00");
  return (
    at.getTime() > now &&
    localDay(at) === day &&
    at.toTimeString().slice(0, 5) === time
  );
}
export function suggestedReminder(day: string, now = Date.now()) {
  if (!day || !valid(day)) return "";
  if (futureTime(day, "09:00", now)) return "09:00";
  const next = new Date(Math.ceil((now + 15 * 60000) / 300000) * 300000);
  const time = next.toTimeString().slice(0, 5);
  return localDay(next) === day && futureTime(day, time, now) ? time : "";
}
export function savePlannedTask(
  sql: DB,
  profile: string,
  d: Draft,
  id?: string,
  now = Date.now(),
) {
  const old = id ? task(sql, id) : undefined;
  if (
    d.remind &&
    (old?.due !== d.due || old.remind !== d.remind) &&
    !futureTime(d.due, d.remind, now)
  )
    throw new InputError(
      "Choose a future reminder time, change the date or remove the reminder.",
    );
  return saveTask(sql, profile, d, localDay(new Date(now)), id);
}
export function movePlannedTasks(
  sql: DB,
  ids: string[],
  due: string,
  now = Date.now(),
) {
  if (due < localDay(new Date(now)))
    throw new InputError("Choose today or a later date.");
  return reschedule(sql, ids, due, now);
}
export function reschedule(sql: DB, ids: string[], due: string, now?: number) {
  let adjusted = "";
  if (!due || !valid(due)) throw new InputError("Choose a valid due date.");
  sql.withTransactionSync(() => {
    for (const id of new Set(ids)) {
      const t = task(sql, id);
      if (t.done || t.status === "Cancelled")
        throw new InputError("Only open tasks can move.");
      const start = t.start > due ? due : t.start;
      let remind = t.remind;
      if (now !== undefined && remind && !futureTime(due, remind, now)) {
        adjusted = remind = suggestedReminder(due, now);
        if (!remind)
          throw new InputError(
            "Choose tomorrow or edit the reminder before moving this task.",
          );
        if (t.repeat !== "Never") {
          // Reuse the local snooze queue so this catch-up never changes the series.
          const nominal = new Date(due + "T" + t.remind).getTime();
          sql.runSync(
            `INSERT INTO notification_jobs(id,scope,kind,record,day,fire,nominal,state,revision,snoozed)
           VALUES(?,'task','Task',?,?,?,?,'Pending',?,1)
           ON CONFLICT(id) DO UPDATE SET fire=excluded.fire,state='Pending',snoozed=1`,
            "dayos-task-" + id + "-" + nominal,
            id,
            due,
            new Date(due + "T" + adjusted).getTime(),
            nominal,
            t.remind,
          );
          remind = t.remind;
        }
      }
      sql.runSync(
        "UPDATE task_details SET due=?,anchor=?,start=?,remind=?,status=CASE WHEN status='Inbox' THEN 'To do' ELSE status END, pristine=0 WHERE id=?",
        due,
        t.due === due ? t.anchor : due,
        start,
        remind,
        id,
      );
      sql.runSync(
        "UPDATE entries SET day=?,updated=? WHERE id=?",
        due,
        Date.now(),
        id,
      );
    }
  });
  return adjusted;
}

function write(
  sql: DB,
  profile: string,
  d: Draft,
  day: string,
  old?: Task,
  origin?: Task,
) {
  const title = d.title.trim(),
    id = old?.id ?? randomUUID(),
    now = Date.now();
  if (!title || title.length > 4000)
    throw new InputError("Enter a task title.");
  if (!valid(d.due) || !valid(d.start) || (d.due && d.start > d.due))
    throw new InputError(
      "Use valid DD-MM-YYYY dates with start before or on the due date.",
    );
  if (!/^\d{0,5}$/.test(d.minutes))
    throw new InputError("Use whole minutes, up to 99,999.");
  if (d.status === "Inbox" && d.due)
    throw new InputError("Inbox tasks must have no due date.");
  if (d.repeat !== "Never" && !d.due)
    throw new InputError("Choose a due date before repeating a task.");
  if (d.remind && (!d.due || !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.remind)))
    throw new InputError("Reminders need a due date and 24-hour time.");
  if (d.steps.some((x) => !x.title.trim()))
    throw new InputError("Fill or remove empty checklist items.");
  if (old?.done)
    throw new InputError("Reopen the completed task before editing.");
  const anchor =
    origin?.anchor ??
    (old && old.due === d.due && old.repeat === d.repeat ? old.anchor : d.due);
  if (old)
    sql.runSync(
      "UPDATE entries SET body=?,day=?,updated=? WHERE id=? AND kind='Task'",
      title,
      d.due || old.due || day,
      now,
      id,
    );
  else
    sql.runSync(
      "INSERT INTO entries(id,profile,kind,body,day,done,created,updated) VALUES(?,?,'Task',?,?,0,?,?)",
      id,
      profile,
      title,
      d.due || day,
      now,
      now,
    );
  sql.runSync(
    `UPDATE task_details SET description=?,priority=?,status=?,start=?,due=?,minutes=?,project=?,repeat_rule=?,anchor=?,remind=?,pristine=? WHERE id=?`,
    d.description.trim(),
    d.priority,
    d.status,
    d.start,
    d.due,
    Number(d.minutes),
    d.project || null,
    d.repeat,
    anchor,
    d.remind,
    origin ? 1 : 0,
    id,
  );
  if (origin)
    sql.runSync(
      "UPDATE task_details SET predecessor=? WHERE id=?",
      origin.id,
      id,
    );
  sql.runSync("DELETE FROM task_labels WHERE task=?", id);
  for (const tag of d.labels
    .split(",")
    .map((x) => x.trim().replace(/^#/, ""))
    .filter(Boolean))
    sql.runSync("INSERT OR IGNORE INTO task_labels VALUES(?,?)", id, tag);
  linkNotes(sql, "task", id, d.notes);
  sql.runSync("DELETE FROM subtasks WHERE task=?", id);
  d.steps.forEach((x, i) =>
    sql.runSync(
      "INSERT INTO subtasks VALUES(?,?,?,?,?,?,?)",
      old && x.id ? x.id : randomUUID(),
      id,
      x.title.trim(),
      +x.done,
      i,
      now,
      now,
    ),
  );
  return id;
}
export function saveTask(
  sql: DB,
  profile: string,
  d: Draft,
  today: string,
  id?: string,
) {
  let key = "";
  sql.withTransactionSync(() => {
    key = write(sql, profile, d, today, id ? task(sql, id) : undefined);
  });
  return key;
}
export function duplicate(sql: DB, id: string, today: string) {
  const t = task(sql, id),
    d = readDraft(sql, t);
  return saveTask(
    sql,
    t.profile,
    {
      ...d,
      status: d.status === "Cancelled" ? "To do" : d.status,
      steps: d.steps.map((s) => ({ ...s, done: false })),
    },
    today,
  );
}
export function complete(sql: DB, ids: string[], done: boolean, today: string) {
  const now = Date.now();
  sql.withTransactionSync(() => {
    for (const id of new Set(ids)) {
      const t = task(sql, id);
      if (!!t.done === done) continue;
      if (t.status === "Cancelled")
        throw new InputError("Restore cancelled tasks before completing them.");
      const child = sql.getFirstSync<{ id: string; pristine: number }>(
        "SELECT id,pristine FROM task_details WHERE predecessor=?",
        id,
      );
      if (!done && child) {
        if (!child.pristine)
          throw new InputError(
            "The next occurrence has changes. Reopen the latest occurrence instead.",
          );
        sql.runSync("DELETE FROM entries WHERE id=?", child.id);
      }
      sql.runSync(
        "UPDATE entries SET done=?,updated=? WHERE id=?",
        +done,
        now,
        id,
      );
      sql.runSync(
        "UPDATE task_details SET completed=?,pristine=0 WHERE id=?",
        done ? now : null,
        id,
      );
      if (done && t.repeat !== "Never") {
        const d = readDraft(sql, t),
          due = nextOccurrence(t, today);
        if (!valid(due)) continue;
        write(
          sql,
          t.profile,
          {
            ...d,
            due,
            status: "To do",
            start: t.start ? plus(due, -days(t.start, t.due)) : "",
            steps: d.steps.map((x) => ({ ...x, done: false })),
          },
          today,
          undefined,
          t,
        );
      }
    }
  });
}
export function changeStatus(sql: DB, ids: string[], status: Draft["status"]) {
  sql.withTransactionSync(() => {
    for (const id of new Set(ids)) {
      const t = task(sql, id);
      if (t.done || (status === "Inbox" && t.due))
        throw new InputError("Choose open tasks. Inbox is for undated tasks.");
      sql.runSync(
        "UPDATE task_details SET status=?,pristine=0 WHERE id=?",
        status,
        id,
      );
      sql.runSync("UPDATE entries SET updated=? WHERE id=?", Date.now(), id);
    }
  });
}
export function reorder(sql: DB, a: string, b: string) {
  sql.withTransactionSync(() => {
    const left = task(sql, a),
      right = task(sql, b);
    for (const [id, pos] of [
      [a, right.position],
      [b, left.position],
    ] as const) {
      sql.runSync(
        "UPDATE task_details SET position=?,pristine=0 WHERE id=?",
        pos,
        id,
      );
      sql.runSync("UPDATE entries SET updated=? WHERE id=?", Date.now(), id);
    }
  });
}
export type Filter = {
  view: Scope | "Wrap up";
  priority?: string;
  project?: string;
  label?: string;
  search?: string;
  status?: string;
  manual?: boolean;
  through?: string;
};
export function reviewCounts(sql: DB, day: string) {
  return sql.getFirstSync<{
    late: number;
    today: number;
    inbox: number;
    next: number;
  }>(
    `
 SELECT count(CASE WHEN d.due<>'' AND d.due<? THEN 1 END) late,
 count(CASE WHEN d.due=? THEN 1 END) today,
 count(CASE WHEN d.due='' THEN 1 END) inbox,
 count(CASE WHEN d.due>? AND d.due<=? THEN 1 END) next
 FROM task_details d JOIN entries e ON e.id=d.id
 WHERE e.done=0 AND d.status<>'Cancelled'`,
    day,
    day,
    day,
    plus(day, 7),
  )!;
}
export function overdueCount(sql: DB, today: string) {
  return sql.getFirstSync<{ n: number }>(
    "SELECT count(*) n FROM task_details d JOIN entries e ON e.id=d.id WHERE e.done=0 AND d.status<>'Cancelled' AND d.due<>'' AND d.due<?",
    today,
  )!.n;
}
export function tasks(sql: DB, today: string, f: Filter) {
  const open = "e.done=0 AND d.status<>'Cancelled'";
  const scopes: Record<Filter["view"], string> = {
    "Wrap up": open + " AND d.due<>'' AND d.due<=?",
    Today: "d.status<>'Cancelled' AND d.due=?",
    Upcoming: open + " AND d.due>?",
    Overdue: open + " AND d.due<>'' AND d.due<?",
    Inbox: open + " AND d.due=''",
    Completed: "e.done=1",
    Cancelled: "d.status='Cancelled'",
    All: "1",
  };
  const where = [scopes[f.view]],
    args: string[] = [];
  if (["Today", "Upcoming", "Overdue", "Wrap up"].includes(f.view))
    args.push(today);
  if (f.through) {
    where.push("d.due<=?");
    args.push(f.through);
  }
  if (f.priority) {
    where.push("d.priority=?");
    args.push(f.priority);
  }
  if (f.status) {
    where.push("d.status=? AND e.done=0");
    args.push(f.status);
  }
  if (f.project) {
    where.push("d.project=?");
    args.push(f.project);
  }
  if (f.label) {
    where.push("EXISTS(SELECT 1 FROM task_labels WHERE task=d.id AND label=?)");
    args.push(f.label);
  }
  if (f.search?.trim()) {
    where.push(
      `(instr(lower(e.body||' '||d.description||' '||coalesce(p.name,'')),lower(?))>0 OR EXISTS(SELECT 1 FROM task_labels WHERE task=d.id AND instr(lower(label),lower(?))>0) OR EXISTS(SELECT 1 FROM subtasks WHERE task=d.id AND instr(lower(title),lower(?))>0))`,
    );
    args.push(...Array(3).fill(f.search.trim()));
  }
  const order = f.manual
    ? "d.position"
    : f.view === "Completed"
      ? "d.completed DESC,d.position"
      : "e.done,d.status='Cancelled',d.due='',d.due,CASE d.priority WHEN 'Urgent' THEN 0 WHEN 'High' THEN 1 WHEN 'Normal' THEN 2 ELSE 3 END,d.position";
  return sql.getAllSync<Task>(
    query + " WHERE " + where.join(" AND ") + " ORDER BY " + order,
    ...args,
  );
}
export function setStep(sql: DB, id: string, step: string, done: boolean) {
  sql.withTransactionSync(() => {
    const current = task(sql, id);
    if (current.done || current.status === "Cancelled")
      throw new InputError("Reopen this task first.");
    const now = Date.now();
    if (
      !sql.runSync(
        "UPDATE subtasks SET done=?,updated=? WHERE id=? AND task=?",
        +done,
        now,
        step,
        id,
      ).changes
    )
      throw new InputError("Checklist changed.");
    sql.runSync("UPDATE task_details SET pristine=0 WHERE id=?", id);
    sql.runSync("UPDATE entries SET updated=? WHERE id=?", now, id);
  });
}
export function attach(
  sql: DB,
  id: string,
  name: string,
  mime: string,
  content: string,
) {
  if (
    !["image/jpeg", "image/png", "text/plain"].includes(mime) ||
    !content ||
    content.length > 1400000
  )
    throw new InputError(
      "Choose a nonempty JPEG, PNG or text file up to 1 MB.",
    );
  sql.withTransactionSync(() => {
    task(sql, id);
    const now = Date.now();
    sql.runSync(
      "INSERT INTO task_files VALUES(?,?,?,?,?,?)",
      randomUUID(),
      id,
      name,
      mime,
      content,
      now,
    );
    sql.runSync("UPDATE task_details SET pristine=0 WHERE id=?", id);
    sql.runSync("UPDATE entries SET updated=? WHERE id=?", now, id);
  });
}
export function reminderJobs(sql: DB, now: number) {
  const today = localDay(new Date(now));
  // Evaluate today's wall times locally (including DST), then fetch only the nearest future jobs.
  const query = `SELECT d.id,d.due,d.remind FROM task_details d JOIN entries e ON d.id=e.id WHERE e.done=0 AND d.status<>'Cancelled' AND remind<>'' AND due`;
  type Reminder = { id: string; due: string; remind: string };
  const rows = sql.getAllSync<Reminder>(query + "=?", today);
  return rows
    .concat(
      sql.getAllSync<Reminder>(
        query + ">? ORDER BY due,remind,d.id LIMIT 40",
        today,
      ),
    )
    .map((t) => {
      const date = new Date(t.due + "T" + t.remind + ":00");
      return {
        ...t,
        date,
        identifier: "dayos-task-" + t.id + "-" + date.getTime(),
      };
    })
    .filter((x) => x.date.getTime() > now)
    .sort(
      (a, b) => a.date.getTime() - b.date.getTime() || a.id.localeCompare(b.id),
    )
    .slice(0, 40);
}
