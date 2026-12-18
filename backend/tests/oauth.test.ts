import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { allowed, auth } from "../google.ts";
import { random, hash, sessions, within, type Store } from "../session.ts";
const env = {
  GOOGLE_CLIENT_ID: "test-client",
  GOOGLE_CLIENT_SECRET: "test-secret",
  GOOGLE_OWNER_EMAIL: "owner@example.org",
};
const identity = {
  sub: "owner",
  email: env.GOOGLE_OWNER_EMAIL,
  email_verified: true,
  nonce: "test",
};
function storage(): Store {
  // Optional local verification with a disposable Redis on loopback.
  const port = process.env.DAYOS_TEST_REDIS_PORT;
  if (port)
    return async (...args) => {
      const output = execFileSync(
        "redis-cli",
        ["-p", port, "--raw", ...args.map(String)],
        { encoding: "utf8" },
      ).trim();
      return args[0] === "EVAL" ? Number(output) : output || null;
    };
  const records = new Map<string, string>();
  return async (cmd, k, v, ...args) => {
    if (cmd === "EVAL") {
      const [key, before, after] = args.map(String) as [string, string, string];
      if (String(k).includes("INCR")) {
        const next = Number(records.get(key) ?? 0) + 1;
        records.set(key, String(next));
        return next;
      }
      if (records.get(key) !== before) return 0;
      if (after) records.set(key, after);
      else records.delete(key);
      return 1;
    }
    if (cmd === "SET") {
      records.set(String(k), String(v));
      return "OK";
    }
    const raw = records.get(String(k));
    if (cmd === "GETDEL") records.delete(String(k));
    return raw;
  };
}
test("owner, issuer-bound client, verified email and nonce required", () => {
  assert(allowed(identity, "test", env));
  for (const invalid of [
    { nonce: "bad" },
    { email_verified: false },
    { email: "other@example.org" },
    { azp: "other" },
    { sub: "" },
  ])
    assert(!allowed({ ...identity, ...invalid }, "test", env));
  assert(!allowed(identity, "test", { ...env, GOOGLE_OWNER_SUB: "another" }));
});
test("server sessions survive handler changes, expire, rotate once and revoke", async () => {
  let now = 1000;
  const store = storage(),
    make = () => sessions(env, store, () => now);
  const first = await make().issue();
  assert(await make().verify("Bearer " + first.access));
  assert(!(await make().verify("Bearer " + first.refresh)));
  assert(
    !(await sessions(
      { ...env, GOOGLE_OWNER_EMAIL: "another@example.org" },
      store,
      () => now,
    ).verify("Bearer " + first.access)),
  );
  now = first.expires;
  assert(!(await make().verify("Bearer " + first.access)));
  const rotated = (
    await Promise.all([
      make().rotate(first.refresh, false),
      make().rotate(first.refresh, false),
    ])
  ).filter(Boolean);
  assert.equal(rotated.length, 1);
  const second = rotated[0]!;
  assert("access" in second);
  assert(await make().verify("Bearer " + second.access));
  await make().rotate(second.refresh, true);
  assert(!(await make().verify("Bearer " + second.access)));
  assert.equal(await make().rotate(second.refresh, false), null);
  const latest = await make().issue();
  now = latest.until;
  assert.equal(await make().rotate(latest.refresh, false), null);
});
for (const welcome of [true, false])
  test(
    "bound one-time exchange and minimal profile scope, welcome=" + welcome,
    async () => {
      const store = storage(),
        proof = hash(random()),
        headers = { "x-vercel-forwarded-for": "192.0.2.3" };
      let nonce = "";
      const run = auth(env, store, async () => ({
        ...identity,
        name: "Owner",
        nonce,
      }));
      const route = "https://example.org/api/auth/";
      const start = await run(
        new Request(
          route +
            "google/start?challenge=" +
            hash(proof) +
            (welcome ? "&purpose=setup" : ""),
          { headers },
        ),
      );
      assert.equal(start.status, 302);
      const params = new URL(start.headers.get("location")!).searchParams;
      assert.equal(params.get("code_challenge_method"), "S256");
      assert.equal(
        params.get("scope"),
        welcome ? "openid email profile" : "openid email",
      );
      nonce = params.get("nonce")!;
      const cookie = start.headers.get("set-cookie")!.split(";")[0]!;
      const callback = (cookie: string) =>
        run(
          new Request(
            route + "google/callback?code=example&state=" + params.get("state"),
            { headers: { ...headers, cookie } },
          ),
        );
      assert.equal((await callback("")).status, 403);
      const result = await callback(cookie);
      assert.equal(result.status, 302);
      assert.equal((await callback(cookie)).status, 403);
      const ticket = new URL(result.headers.get("location")!).searchParams.get(
        "ticket",
      );
      const exchange = (proof: string) =>
        run(
          new Request(route + "session", {
            method: "POST",
            headers: { ...headers, "content-type": "application/json" },
            body: JSON.stringify({ action: "exchange", proof, ticket }),
          }),
        );
      assert.equal((await exchange(hash("different"))).status, 401);
      const reply = await exchange(proof);
      assert.equal(reply.status, 200);
      const resultBody = await reply.json();
      assert.deepEqual(
        resultBody.profile,
        welcome ? { name: "Owner", email: identity.email } : undefined,
      );
      assert(await sessions(env, store).verify("Bearer " + resultBody.access));
      assert(!result.headers.get("location")!.includes(identity.email));
      const renewal = await sessions(env, store).rotate(
        resultBody.refresh,
        false,
      );
      assert(renewal && !("profile" in renewal));
      assert.equal((await exchange(proof)).status, 401);
    },
  );
test("shared counter rejects attempts above the limit", async () => {
  const db = storage(),
    key = random();
  assert(await within(db, key, 60, 1));
  assert(!(await within(db, key, 60, 1)));
});
test("session endpoint enforces its byte limit without a content length", async () => {
  const response = await auth(
    env,
    storage(),
  )(
    new Request("https://example.org/api/auth/session", {
      method: "POST",
      headers: {
        "x-vercel-forwarded-for": "127.0.0.1",
        "content-type": "application/json",
      },
      body: JSON.stringify({ action: "refresh", refresh: "a".repeat(1200) }),
    }),
  );
  assert.equal(response.status, 400);
});
