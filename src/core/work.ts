import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { amount, dateValid, decimal, InputError } from "./ledger";
import { projectDraft, projects, ProjectDraft, saveProject } from "./tasks";
import { fresh } from "./calendar";

export const sections = [
  "Client",
  "Freelance",
  "Application",
  "Learning",
] as const;
export type Section = (typeof sections)[number];
export type Area = Exclude<Section, "Client">;
export const stages = [
  "Interested",
  "Applied",
  "Screening",
  "Interview",
  "Assessment",
  "Offer",
  "Rejected",
  "Accepted",
] as const;
export const statuses = ["Active", "Prospect", "Inactive"] as const;
export const clientBlank = {
  name: "",
  business: "",
  phone: "",
  email: "",
  notes: "",
  status: "Active" as (typeof statuses)[number],
};
export type Client = typeof clientBlank & { id: string; updated: number };
export function clients(sql: DB) {
  return sql.getAllSync<Client>(
    "SELECT * FROM clients ORDER BY name COLLATE NOCASE",
  );
}
export function saveClient(sql: DB, d: typeof clientBlank, prior?: Client) {
  if (!d.name.trim() || !statuses.includes(d.status))
    throw new InputError("Enter a client name and status.");
  if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()))
    throw new InputError("Check the email address.");
  const id = prior?.id ?? randomUUID(),
    fields = [
      d.name.trim(),
      d.business.trim(),
      d.phone.trim(),
      d.email.trim(),
      d.notes,
      d.status,
      Math.max(Date.now(), (prior?.updated ?? 0) + 1),
    ];
  if (prior) {
    if (
      !sql.runSync(
        "UPDATE clients SET name=?,business=?,phone=?,email=?,notes=?,status=?,updated=? WHERE id=? AND updated=?",
        ...fields,
        id,
        prior.updated,
      ).changes
    )
      throw new InputError("Client changed. Reopen the record.");
  } else
    sql.runSync("INSERT INTO clients VALUES(?,?,?,?,?,?,?,?)", id, ...fields);
  return id;
}
const kinds = {
  Freelance: "Freelance",
  Learning: "Education",
  Application: "Work",
} as const;
export function areaOf(sql: DB, id: string) {
  return sql.getFirstSync<{ area: Area }>(
    "SELECT 'Freelance' area FROM freelance_projects WHERE project=? UNION ALL SELECT 'Application' FROM applications WHERE project=? UNION ALL SELECT 'Learning' FROM learning_goals WHERE project=?",
    id,
    id,
    id,
  )?.area;
}
export function listWork(sql: DB, area: Area) {
  return sql.getAllSync<{
    id: string;
    name: string;
    status: string;
    deadline: string;
    client: string | null;
    detail: string | null;
  }>(
    `SELECT p.id,p.name,p.status,p.deadline,f.client,coalesce(c.name,a.stage,g.skill) detail FROM projects p LEFT JOIN freelance_projects f ON p.id=f.project LEFT JOIN clients c ON c.id=f.client LEFT JOIN applications a ON a.project=p.id LEFT JOIN learning_goals g ON g.project=p.id WHERE p.kind=? AND (?<>'Application' OR a.project IS NOT NULL) ORDER BY p.status,p.deadline='',p.deadline,p.name`,
    kinds[area],
    area,
  );
}
export function workDraft(sql: DB, area: Area, day: string, id?: string) {
  const prior = id ? projects(sql).find((p) => p.id === id) : undefined;
  if (id && (!prior || prior.kind !== kinds[area]))
    throw new InputError("Project unavailable.");
  const base: ProjectDraft = prior
    ? projectDraft(sql, prior)
    : {
        name: "",
        kind: kinds[area],
        priority: "Normal",
        status: "Active",
        description: "",
        deadline: "",
        colour: area === "Learning" ? "Sage" : "Clay",
        icon: area === "Learning" ? "Book" : "Briefcase",
        notes: [],
        transactions: [],
      };
  const saved = id
    ? sql.getFirstSync<{
        client: string;
        quote: number;
        start: string;
        terms: string;
      }>("SELECT * FROM freelance_projects WHERE project=?", id)
    : null;
  const job = id
    ? sql.getFirstSync<{
        company: string;
        role: string;
        applied: string;
        url: string;
        contact: string;
        salary: string;
        notes: string;
        stage: (typeof stages)[number];
      }>("SELECT * FROM applications WHERE project=?", id)
    : null;
  const goal = id
    ? sql.getFirstSync<{ skill: string; topics: string; roadmap: string }>(
        "SELECT * FROM learning_goals WHERE project=?",
        id,
      )
    : null;
  return {
    ...base,
    original: JSON.stringify([base, saved, job, goal]),
    area,
    client: saved?.client ?? "",
    quote: saved ? decimal(saved.quote) : "",
    start: saved?.start ?? (prior ? "" : day),
    terms: saved?.terms ?? "",
    company: job?.company ?? "",
    role: job?.role ?? "",
    applied: job?.applied ?? "",
    url: job?.url ?? "",
    contact: job?.contact ?? "",
    salary: job?.salary ?? "",
    remarks: job?.notes ?? "",
    stage: job?.stage ?? "Interested",
    skill: goal?.skill ?? "",
    topics: goal?.topics ?? "",
    roadmap: goal?.roadmap ?? "",
  };
}
export type Work = ReturnType<typeof workDraft>;
function validateURL(url: string) {
  if (url && !/^https?:\/\/[^\s/]+(?:\/\S*)?$/i.test(url))
    throw new InputError("Use an http or https link.");
}
export function saveWork(sql: DB, d: Work, id?: string) {
  const a = d.area;
  if (id && workDraft(sql, a, "", id).original !== d.original)
    throw new InputError(
      "Project links or details changed. Reopen the project.",
    );
  if (id && (areaOf(sql, id) ?? a) !== a)
    throw new InputError("This project belongs to another workspace.");
  let name = d.name,
    status = d.status;
  if (a === "Application") {
    if (!d.company.trim() || !d.role.trim() || !stages.includes(d.stage))
      throw new InputError("Enter the company and role.");
    if (d.applied && !dateValid(d.applied))
      throw new InputError("Check the application date.");
    validateURL(d.url.trim());
    name = d.name.trim() || [d.company.trim(), d.role.trim()].join(" · ");
    status = ["Accepted", "Rejected"].includes(d.stage) ? "Finished" : "Active";
  }
  if (a === "Learning" && !d.skill.trim())
    throw new InputError("Enter a skill.");
  if (a === "Freelance") {
    if (!d.client) throw new InputError("Choose a client first.");
    if (
      !dateValid(d.start) ||
      d.start < "1900-01-01" ||
      d.start > "2199-12-31" ||
      (d.deadline && d.start > d.deadline)
    )
      throw new InputError("Check start date and deadline.");
  }
  return saveProject(sql, { ...d, name, status, kind: kinds[a] }, id, (key) => {
    let action =
      (id ? "Updated " : "Created ") + a.toLowerCase() + " · " + status;
    if (a === "Freelance") {
      const quote = /^0(?:\.0{1,2})?$/.test(d.quote.trim())
        ? 0
        : amount(d.quote);
      sql.runSync(
        "INSERT INTO freelance_projects VALUES(?,?,?,?,?) ON CONFLICT(project) DO UPDATE SET client=excluded.client,quote=excluded.quote,start=excluded.start,terms=excluded.terms",
        key,
        d.client,
        quote,
        d.start,
        d.terms,
      );
      action += " · quote " + decimal(quote);
    } else if (a === "Application") {
      sql.runSync(
        "INSERT INTO applications VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(project) DO UPDATE SET company=excluded.company,role=excluded.role,applied=excluded.applied,url=excluded.url,contact=excluded.contact,salary=excluded.salary,notes=excluded.notes,stage=excluded.stage",
        key,
        d.company.trim(),
        d.role.trim(),
        d.applied,
        d.url.trim(),
        d.contact,
        d.salary,
        d.remarks,
        d.stage,
      );
      action = "Application · " + d.stage;
    } else
      sql.runSync(
        "INSERT INTO learning_goals VALUES(?,?,?,?) ON CONFLICT(project) DO UPDATE SET skill=excluded.skill,roadmap=excluded.roadmap,topics=excluded.topics",
        key,
        d.skill,
        d.roadmap,
        d.topics,
      );
    sql.runSync(
      "INSERT INTO work_history(project,action,at) VALUES(?,?,?)",
      key,
      action,
      Date.now(),
    );
  });
}
export function profit(sql: DB, id: string, today: string) {
  const row = sql.getFirstSync<{ quote: number }>(
    "SELECT quote FROM freelance_projects WHERE project=?",
    id,
  );
  if (!row) throw new InputError("Save the project terms first.");
  const entries = sql.getAllSync<{
    id: string;
    kind: string;
    day: string;
    description: string;
    amount: number;
  }>(
    "SELECT l.id,l.kind,l.day,l.description,l.amount FROM ledger l JOIN project_ledger x ON x.entry=l.id WHERE x.project=? AND l.kind IN ('Income','Expense','Refund') ORDER BY day DESC,l.created DESC",
    id,
  );
  let received = 0n,
    cost = 0n;
  for (const r of entries) {
    if (r.day > today) continue;
    if (r.kind === "Income") received += BigInt(r.amount);
    else cost += BigInt(r.amount) * (r.kind === "Refund" ? -1n : 1n);
  }
  const quote = BigInt(row.quote);
  return {
    entries,
    quote,
    received,
    cost,
    outstanding: quote > received ? quote - received : 0n,
    credit: received > quote ? received - quote : 0n,
    realized: received - cost,
    estimated: quote - cost,
  };
}
export function available(sql: DB, id: string) {
  return sql.getAllSync<{
    id: string;
    description: string;
    kind: string;
    day: string;
    amount: number;
  }>(
    "SELECT id,description,kind,day,amount FROM ledger WHERE kind IN ('Income','Expense','Refund') AND NOT EXISTS(SELECT 1 FROM project_ledger WHERE entry=ledger.id AND project<>?) ORDER BY day DESC,created DESC",
    id,
  );
}
export function activity(sql: DB, id: string) {
  return {
    tasks: sql.getAllSync<{
      id: string;
      body: string;
      done: number;
      due: string;
    }>(
      "SELECT e.id,e.body,e.done,d.due FROM entries e JOIN task_details d ON d.id=e.id WHERE d.project=? AND d.status<>'Cancelled' ORDER BY e.done,d.due",
      id,
    ),
    events: sql.getAllSync<{
      id: string;
      title: string;
      start: string;
      starts: string;
    }>(
      "SELECT id,title,start,starts FROM events WHERE project=? ORDER BY start DESC,starts",
      id,
    ),
    history: sql.getAllSync<{ id: number; action: string; at: number }>(
      "SELECT * FROM work_history WHERE project=? ORDER BY id DESC",
      id,
    ),
    resources: sql.getAllSync<{ id: string; title: string; url: string }>(
      "SELECT * FROM learning_resources WHERE project=?",
      id,
    ),
    focus: sql
      .getAllSync<{ elapsed: number }>(
        "SELECT elapsed FROM focus_sessions WHERE project=? AND category='Study' AND ended IS NOT NULL AND mode NOT IN ('Short break','Long break')",
        id,
      )
      .reduce((n, s) => n + s.elapsed, 0),
  };
}
export function resource(sql: DB, id: string, title: string, url: string) {
  if (!title.trim()) throw new InputError("Enter a resource name.");
  validateURL(url.trim());
  sql.runSync(
    "INSERT INTO learning_resources VALUES(?,?,?,?)",
    randomUUID(),
    id,
    title.trim(),
    url.trim(),
  );
}
export const appointments = [
  "Interview",
  "Follow-up",
  "Payment reminder",
  "Study block",
] as const;
export type Appointment = (typeof appointments)[number];
export function appointment(
  day: string,
  project: string,
  label: string,
  purpose: Appointment,
) {
  return {
    ...fresh(day, "30 min"),
    project,
    title: (purpose + " · " + label).slice(0, 160),
    category:
      purpose === "Interview"
        ? ("Interview" as const)
        : purpose === "Study block"
          ? ("Time block" as const)
          : ("Reminder" as const),
  };
}
export function attachWork(
  sql: DB,
  id: string,
  name: string,
  mime: string,
  content: string,
) {
  if (
    !content ||
    content.length > 1400000 ||
    !["application/pdf", "image/jpeg", "image/png", "text/plain"].includes(mime)
  )
    throw new InputError("Check the file type or size.");
  sql.runSync(
    "INSERT INTO work_files VALUES(?,?,?,?,?,?)",
    randomUUID(),
    id,
    name,
    mime,
    content,
    Date.now(),
  );
}
