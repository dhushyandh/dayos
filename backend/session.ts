import { createHash, randomBytes } from "node:crypto";
export const random = () => randomBytes(32).toString("base64url");
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const valid = (s: unknown): s is string =>
  typeof s === "string" && /^[A-Za-z0-9_-]{43}$/.test(s);
export type Store = (...args: (string | number)[]) => Promise<unknown>;
export function redis(env: NodeJS.ProcessEnv): Store {
  return async (...args) => {
    const url = env.UPSTASH_REDIS_REST_URL,
      token = env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !/^https:\/\/[\w.-]+\.upstash\.io\/?$/.test(url) || !token)
      throw Error("Session configuration");
    const response = await fetch(url, {
      method: "POST",
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      redirect: "error",
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify(args),
    });
    if (!response.ok) throw Error("Session storage");
    const data = await response.json();
    if (data.error || !("result" in data)) throw Error("Session storage");
    return data.result;
  };
}
export async function within(
  store: Store,
  key: string,
  seconds: number,
  limit: number,
) {
  const count = await store(
    "EVAL",
    "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n",
    1,
    "dayos:limit:" + key,
    seconds,
  );
  return typeof count === "number" && count > 0 && count <= limit;
}
export function owner(env: NodeJS.ProcessEnv) {
  const email = env.GOOGLE_OWNER_EMAIL?.trim().toLowerCase();
  if (!email || !env.GOOGLE_CLIENT_ID)
    throw Error("Missing owner configuration");
  return hash(
    env.GOOGLE_CLIENT_ID + "|" + email + "|" + (env.GOOGLE_OWNER_SUB ?? ""),
  );
}
// Each device has one record. Rotation invalidates both old tokens atomically.
const swap = `if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end
if ARGV[2]=='' then return redis.call('DEL',KEYS[1]) end
redis.call('SET',KEYS[1],ARGV[2],'KEEPTTL');return 1`;
export function sessions(
  env: NodeJS.ProcessEnv,
  db = redis(env),
  clock = Date.now,
) {
  function pair(id: string, until: number) {
    const access = random(),
      refresh = random(),
      expires = Math.min(clock() + 900000, until);
    const record = JSON.stringify({
      owner: owner(env),
      access: hash(access),
      refresh: hash(refresh),
      expires,
      until,
    });
    return {
      record,
      tokens: {
        access: id + "." + access,
        refresh: id + "." + refresh,
        expires,
        until,
      },
    };
  }
  const key = (id: string) => "dayos:session:" + hash(id);
  async function lookup(token: string, kind: "access" | "refresh") {
    const [id, secret, ...rest] = token.split(".");
    if (!valid(id) || !valid(secret) || rest.length) return null;
    const raw = await db("GET", key(id));
    if (typeof raw !== "string") return null;
    const r = JSON.parse(raw);
    if (
      r.owner !== owner(env) ||
      r[kind] !== hash(secret) ||
      r.until <= clock() ||
      (kind === "access" && r.expires <= clock())
    )
      return null;
    return { id, raw, until: r.until as number };
  }
  return {
    async issue() {
      const id = random(),
        p = pair(id, clock() + 2592000000);
      if ((await db("SET", key(id), p.record, "EX", 2592000, "NX")) !== "OK")
        throw Error("Session not saved");
      return p.tokens;
    },
    async verify(header: string | null) {
      return (
        !!header?.startsWith("Bearer ") &&
        !!(await lookup(header.slice(7), "access"))
      );
    },
    async rotate(token: string, logout: boolean) {
      const old = await lookup(token, "refresh");
      if (!old) return null;
      const replacement = pair(old.id, old.until);
      if (
        (await db(
          "EVAL",
          swap,
          1,
          key(old.id),
          old.raw,
          logout ? "" : replacement.record,
        )) !== 1
      )
        return null;
      return logout ? { revoked: true } : replacement.tokens;
    },
  };
}
