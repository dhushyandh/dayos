import { validPhoto } from "./photo";
import { languages, tones } from "../../backend/contract";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { z } from "zod";
export const startup = [
  "Today",
  "Finance",
  "Planner",
  "Notes",
  "More",
] as const;
export const priority = ["Low", "Normal", "High", "Urgent"] as const;
export const scopes = ["calendar", "task", "routine", "finance"] as const;
export const logos = [
  "Daybreak",
  "Folio",
  "Bloom",
  "Stride",
  "Orbit",
  "Meridian",
] as const;
export type Logo = (typeof logos)[number];
const format = z.object({
  launchOnly: z.boolean().optional(),
  writeEnabled: z.boolean().default(false),
  writeLanguage: z.enum(languages).default("English"),
  writeTone: z.enum(tones).default("Natural"),
  logo: z.enum(logos).default("Daybreak"),
  email: z.string().trim().max(254).email().or(z.literal("")).default(""),
  phone: z
    .string()
    .trim()
    .regex(/^(?:[+\d][\d ()-]{4,24})?$/)
    .default(""),
  occupation: z.string().trim().max(80).default(""),
  bio: z.string().trim().max(280).default(""),
  start: z.enum(startup).default("Today"),
  priority: z.enum(priority).default("Normal"),
  account: z.string().default(""),
  date: z
    .enum(["15 Dec 2026", "15/12/2026", "2026-12-15"])
    .default("15 Dec 2026"),
  walletColors: z.record(z.string(), z.number().int().min(0).max(4)).optional(),
  haptics: z.boolean().default(true),
  alerts: z.boolean().default(true),
  muted: z.array(z.enum(scopes)).default([]),
  privateAlerts: z.boolean().default(false),
});
export const validProfileEmail = (value: string) =>
  format.shape.email.safeParse(value).success;
export type Local = z.infer<typeof format>;
export function local(sql: DB) {
  const row = sql.getFirstSync<{ settings: string }>(
    "SELECT settings FROM local_preferences JOIN profile ON owner=profile.id",
  );
  return format.parse(row ? JSON.parse(row.settings) : {});
}
export function saveLocal(sql: DB, value: Local) {
  const encoded = JSON.stringify(format.parse(value));
  if (
    !sql.runSync(
      "INSERT OR REPLACE INTO local_preferences SELECT id,? FROM profile",
      encoded,
    ).changes
  )
    throw Error("No profile");
}
export function savePersonal(
  sql: DB,
  owner: string,
  name: string,
  info: Pick<Local, "email" | "phone" | "bio" | "occupation">,
  photo: string,
) {
  if (!name.trim() || name.trim().length > 48) throw Error("Invalid name");
  if (photo && !validPhoto(photo)) throw Error("Invalid image");
  sql.withTransactionSync(() => {
    if (
      !sql.runSync(
        "UPDATE profile SET name=?,updated=? WHERE id=?",
        name.trim(),
        Date.now(),
        owner,
      ).changes
    )
      throw Error("Profile changed");
    saveLocal(sql, {
      ...local(sql),
      email: info.email,
      phone: info.phone,
      bio: info.bio,
      occupation: info.occupation,
    });
    if (photo === avatar(sql)) return;
    if (photo)
      sql.runSync(
        "INSERT OR REPLACE INTO local_avatar VALUES(?,?)",
        owner,
        photo,
      );
    else sql.runSync("DELETE FROM local_avatar WHERE owner=?", owner);
  });
  avatars.set(sql, { owner, image: photo });
}
// Avatar is installation-local and only replaced through savePersonal.
const avatars = new WeakMap<DB, { owner: string; image: string }>();
export function avatar(sql: DB) {
  const owner = sql.getFirstSync<{ id: string }>(
    "SELECT id FROM profile LIMIT 1",
  )?.id;
  if (!owner) return "";
  const cached = avatars.get(sql);
  if (cached?.owner === owner) return cached.image;
  const image =
    sql.getFirstSync<{ image: string }>(
      "SELECT image FROM local_avatar WHERE owner=?",
      owner,
    )?.image ?? "";
  avatars.set(sql, { owner, image });
  return image;
}
export function summary(sql: DB) {
  return sql.getFirstSync<{
    tasks: number;
    notes: number;
    minutes: number;
    logs: number;
    payments: number;
  }>(`SELECT
(SELECT count(*) FROM entries WHERE kind='Task' AND done=1) tasks,
(SELECT count(*) FROM notebook WHERE trashed IS NULL) notes,
(SELECT coalesce(sum(elapsed),0)/60000 FROM focus_sessions WHERE ended IS NOT NULL) minutes,
(SELECT count(*) FROM habit_logs) logs,(SELECT count(*) FROM ledger) payments`)!;
}
export function usage(sql: DB) {
  const database = sql.getFirstSync<{ bytes: number }>(
    "SELECT page_count*page_size bytes FROM pragma_page_count,pragma_page_size",
  )!.bytes;
  const attachments = ["task_files", "note_files", "work_files"].reduce(
    (n, t) =>
      n +
      sql.getFirstSync<{ bytes: number }>(
        "SELECT coalesce(sum(length(CAST(content AS BLOB))),0) bytes FROM " + t,
      )!.bytes,
    0,
  );
  const backups = sql.getFirstSync<{ bytes: number }>(
    "SELECT coalesce(sum(bytes),0) bytes FROM backup_history",
  )!.bytes;
  return { database, attachments, backups, total: database + backups };
}
export function enabled(sql: DB, scope: (typeof scopes)[number]) {
  const d = local(sql);
  return d.alerts && !d.muted.includes(scope);
}
export function unread(sql: DB) {
  return sql.getFirstSync<{ n: number }>(
    "SELECT count(*) n FROM notification_history h LEFT JOIN history_reads r ON h.id=r.id WHERE r.id IS NULL",
  )!.n;
}
export function markRead(sql: DB, id?: number, read = true) {
  if (!read && id !== undefined)
    sql.runSync("DELETE FROM history_reads WHERE id=?", id);
  else
    sql.runSync(
      "INSERT OR IGNORE INTO history_reads SELECT id FROM notification_history WHERE ? IS NULL OR id=?",
      id ?? null,
      id ?? null,
    );
}
export function removeHistory(sql: DB, id?: number) {
  sql.runSync(
    "DELETE FROM notification_history WHERE ? IS NULL OR id=?",
    id ?? null,
    id ?? null,
  );
}
