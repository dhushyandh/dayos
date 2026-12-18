import { local, saveLocal } from "./local";
import { balances, checkName } from "./ledger";
import * as Secure from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import { defaultDatabaseDirectory, openDatabaseSync } from "expo-sqlite";
import { drizzle } from "drizzle-orm/expo-sqlite";
import { eq } from "drizzle-orm";
import { migrations } from "./migrations";
import {
  accounts,
  entries,
  profiles,
  setup,
  Profile,
  accountTypes,
  parseMoney,
} from "./schema";
const name = "dayos.db";
async function connect() {
  let key = await Secure.getItemAsync("dayos.db.v1");
  if (!key) {
    if (
      !defaultDatabaseDirectory ||
      new File("file://" + defaultDatabaseDirectory, name).exists
    )
      throw Error("Key unavailable");
    key = Array.from(await Crypto.getRandomBytesAsync(32), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    await Secure.setItemAsync("dayos.db.v1", key);
  }
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid key");
  const sql = openDatabaseSync(name);
  try {
    sql.execSync(`PRAGMA key = "x'${key}'";`);
    if (!sql.getFirstSync("PRAGMA cipher_version"))
      throw Error("Native SQLCipher required");
    sql.execSync("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;");
    const version = sql.getFirstSync<{ user_version: number }>(
      "PRAGMA user_version",
    )!.user_version;
    if (version > migrations.length) throw Error("Upgrade required");
    if (version < migrations.length)
      sql.withTransactionSync(() => {
        migrations.slice(version).forEach((m) => sql.execSync(m));
        if (
          sql.getFirstSync("PRAGMA foreign_key_check") ||
          sql.getFirstSync<{ quick_check: string }>("PRAGMA quick_check")
            ?.quick_check !== "ok"
        )
          throw Error("Integrity failure");
        sql.execSync("PRAGMA user_version=" + migrations.length);
      });
    return { db: drizzle(sql), sql };
  } catch (e) {
    sql.closeSync();
    throw e;
  }
}
let opening: ReturnType<typeof connect> | undefined;
export function open() {
  return (opening ??= connect().catch((e) => {
    opening = undefined;
    throw e;
  }));
}
export type Connection = Awaited<ReturnType<typeof open>>;
export type Owner = typeof profiles.$inferSelect;
export type AccountInput = {
  name: string;
  kind: (typeof accountTypes)[number];
  amount: string;
};
function stamp() {
  const now = Date.now();
  return { id: Crypto.randomUUID(), created: now, updated: now };
}
export function addAccount({ db, sql }: Connection, p: Owner, a: AccountInput) {
  if (!a.name.trim() || !accountTypes.includes(a.kind))
    throw Error("Check account");
  db.insert(accounts)
    .values({
      ...stamp(),
      name: checkName(sql, a.name),
      kind: a.kind,
      opening: parseMoney(a.amount),
      currency: p.currency,
      profile: p.id,
    })
    .run();
}
export function initialize(
  c: Connection,
  profile: Profile,
  initial?: AccountInput,
  email?: string,
) {
  const owner = { ...stamp(), ...setup.parse(profile) };
  c.sql.withTransactionSync(() => {
    c.db.insert(profiles).values(owner).run();
    if (email) saveLocal(c.sql, { ...local(c.sql), email });
    if (initial) addAccount(c, owner, initial);
  });
  return owner;
}
export function update(c: Connection, p: Owner) {
  c.db
    .update(profiles)
    .set({ ...setup.parse(p), updated: Date.now() })
    .where(eq(profiles.id, p.id))
    .run();
}
export function capture(
  c: Connection,
  p: Owner,
  kind: "Task" | "Note",
  body: string,
  day: string,
) {
  c.db
    .insert(entries)
    .values({
      ...stamp(),
      profile: p.id,
      kind,
      body: body.trim(),
      day,
      done: false,
    })
    .run();
}
export function snapshot(c: Connection) {
  const deltas = balances(c.sql);
  return {
    wallets: c.db
      .select()
      .from(accounts)
      .all()
      .map((a) => ({
        ...a,
        balance: BigInt(a.opening) + (deltas.get(a.id) ?? 0n),
      })),
  };
}
