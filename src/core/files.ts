import type { SQLiteDatabase as DB } from "expo-sqlite";
import { File, Paths } from "expo-file-system";
import { StorageAccessFramework as SAF } from "expo-file-system/legacy";
import { getDocumentAsync } from "expo-document-picker";
import { randomUUID } from "expo-crypto";
import { backup } from "./portable";
type Copy = { id: string; created: number; kind: string; bytes: number };
export function copies(sql: DB) {
  return sql.getAllSync<Copy>(
    "SELECT * FROM backup_history ORDER BY created DESC",
  );
}
function location(id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw Error("Invalid file name");
  return new File(Paths.document, "dayos-" + id + ".dayos");
}
export function readCopy(id: string) {
  const f = location(id);
  if (f.size > 12 * 1024 * 1024) throw Error("Oversized archive");
  return f.textSync();
}
export function localCopy(sql: DB, pass: string, kind: "Safety" | "Backup") {
  const file = backup(sql, pass),
    id = randomUUID(),
    dest = location(id);
  dest.create();
  try {
    dest.write(file);
    if (readCopy(id) !== file) throw Error("Verification failed");
    sql.runSync(
      "INSERT INTO backup_history VALUES(?,?,?,?)",
      id,
      Date.now(),
      kind,
      dest.size,
    );
    return id;
  } catch (e) {
    if (dest.exists) dest.delete();
    throw e;
  }
}
export async function exportFile(text: string, ext: "dayos" | "csv" | "json") {
  const dir = await SAF.requestDirectoryPermissionsAsync();
  if (!dir.granted) return false;
  const name = "DayOS-" + Date.now() + "." + ext;
  const uri = await SAF.createFileAsync(
    dir.directoryUri,
    name,
    ext === "dayos"
      ? "application/octet-stream"
      : ext === "csv"
        ? "text/csv"
        : "application/json",
  );
  await SAF.writeAsStringAsync(uri, text);
  if ((await SAF.readAsStringAsync(uri)) !== text)
    throw Error("Readback failed");
  return true;
}
// Only encrypted text crosses a picker-driven background lock.
let pending = "";
export function pendingFile() {
  return pending;
}
export function clearFile() {
  pending = "";
}
export async function pickFile() {
  const r = await getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
  if (r.canceled) return false;
  const f = new File(r.assets[0]!.uri);
  try {
    if (!f.size || f.size > 12 * 1024 * 1024) throw Error("Invalid size");
    const text = f.textSync();
    if (!text.startsWith("DayOS.1.")) throw Error("Invalid file");
    pending = text;
    return true;
  } finally {
    if (f.exists && f.uri.startsWith(Paths.cache.uri.replace(/\/?$/, "/")))
      f.delete();
  }
}
