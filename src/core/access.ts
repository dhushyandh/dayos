import { local, saveLocal } from "./local";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import * as Secure from "expo-secure-store";
import { randomUUID } from "expo-crypto";
import { seal, unseal } from "./vault";
type Policy = {
  pin_id: string;
  timeout: number;
  attempts: number;
  retry: number;
};
export function policy(sql: DB) {
  const p = sql.getFirstSync<Policy>("SELECT * FROM device_policy WHERE id=1");
  if (!p) throw Error("Missing lock settings");
  return p;
}
export const lockDelays = [
  "Immediately",
  "1 min",
  "5 min",
  "15 min",
  "Only on launch",
] as const;
export type LockDelay = (typeof lockDelays)[number];
export function setLockDelay(sql: DB, delay: LockDelay) {
  sql.withTransactionSync(() => {
    const launchOnly = delay === "Only on launch";
    if (!launchOnly)
      sql.runSync(
        "UPDATE device_policy SET timeout=? WHERE id=1",
        delay === "Immediately" ? 0 : parseInt(delay, 10),
      );
    saveLocal(sql, { ...local(sql), launchOnly });
  });
}
export function backgroundPolicy(sql: DB) {
  return { ...policy(sql), launchOnly: local(sql).launchOnly === true };
}
export function lockDelay(p: Policy & { launchOnly?: boolean }): LockDelay {
  return p.launchOnly
    ? "Only on launch"
    : (lockDelays.find((x) => parseInt(x, 10) === p.timeout) ?? "Immediately");
}
export function requiresUnlock(p: Pick<Policy, "pin_id">, biometric: boolean) {
  return biometric || !!p.pin_id;
}
export function shouldLock(
  p: Policy & { launchOnly?: boolean },
  bio: boolean,
  away: number,
) {
  return (
    !p.launchOnly &&
    requiresUnlock(p, bio) &&
    (away < 0 || away >= p.timeout * 60000)
  );
}
const key = (id: string) => "dayos.pin." + id;
export function verifyPin(sql: DB, pin: string, now = Date.now()) {
  const p = policy(sql);
  if (!p.pin_id || p.retry > now) return false;
  const record = Secure.getItem(key(p.pin_id));
  if (!record) return false;
  let ok = false;
  try {
    ok = unseal(record, pin, "pin") === p.pin_id;
  } catch {}
  const attempts = ok ? 0 : p.attempts + 1;
  sql.runSync(
    "UPDATE device_policy SET attempts=?,retry=?",
    attempts,
    attempts < 5 ? 0 : now + Math.min(900, 30 * 2 ** (attempts - 5)) * 1000,
  );
  return ok;
}
export function changePin(sql: DB, old: string, next: string) {
  const prior = policy(sql).pin_id;
  if (prior && !verifyPin(sql, old))
    throw Error("Current PIN incorrect or temporarily locked.");
  const id = next ? randomUUID() : "";
  if (id) {
    Secure.setItem(key(id), seal(id, next, "pin"));
    if (unseal(Secure.getItem(key(id)) ?? "", next, "pin") !== id)
      throw Error("Cannot verify new PIN");
  }
  sql.runSync("UPDATE device_policy SET pin_id=?,attempts=0,retry=0", id);
  if (prior) void Secure.deleteItemAsync(key(prior)).catch(() => {});
}
