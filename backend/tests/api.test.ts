import test from "node:test";
import assert from "node:assert/strict";
import { handler as create } from "../api/write.ts";
import { actions } from "../contract.ts";
const env = {
  WRITE_ENABLED: "true",

  GEMINI_API_KEY: "server-secret",
  WRITE_DAILY_CAP: "10",
};
const token = "a".repeat(43) + "." + "b".repeat(43);
const security = {
  verify: async (header: string | null) => header === "Bearer " + token,
  reserve: async () => true,
};
function handler(env: NodeJS.ProcessEnv, send: typeof fetch, clock = Date.now) {
  return create(env, send, clock, security);
}
const input = {
  action: "Translate",
  context: "Note",
  tone: "Natural",
  language: "Tamil",
  text: "Private draft",
};
const req = (v: unknown = input, ip = "192.0.2.1", code = token) =>
  new Request("https://example.org/api/write", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-vercel-forwarded-for": ip,
      authorization: "Bearer " + code,
    },
    body: JSON.stringify(v),
  });
const good = async () =>
  Response.json({
    candidates: [
      {
        finishReason: "STOP",
        content: {
          parts: [{ thought: true, text: "internal" }, { text: "வணக்கம்" }],
        },
      },
    ],
  });
test("strict input and fail-closed configuration", async () => {
  const run = handler(env, good);
  assert.equal((await handler({}, good)(req())).status, 503);
  assert.equal(
    (await handler({ ...env, WRITE_DAILY_CAP: "0" }, good)(req())).status,
    503,
  );
  assert.equal((await run(req(input, ""))).status, 403);
  assert.equal((await run(new Request("https://example.org"))).status, 405);
  assert.equal(
    (await run(new Request("https://example.org", { method: "POST" }))).status,
    415,
  );
  for (const change of [
    { text: " " },
    { text: "x".repeat(2401) },
    { text: "x".repeat(16001) },
    { profile: "p" },
    { action: "bad" },
    { language: "bad" },
    { tone: "bad" },
    { context: "bad" },
  ]) {
    assert.equal(
      (await handler(env, good)(req({ ...input, ...change }))).status,
      400,
    );
  }
});
test("private credentials fail closed and never reach Gemini", async () => {
  let calls = 0;
  const send = async () => {
    calls++;
    return good();
  };
  assert.equal((await create(env, send)(req())).status, 503);
  const run = handler(env, send);
  assert.equal((await run(req(input, "192.0.2.1", ""))).status, 401);
  assert.equal(
    (await run(req(input, "192.0.2.1", "b".repeat(64)))).status,
    401,
  );
  assert.equal(calls, 0);
  assert.equal((await run(req())).status, 200);
  assert.equal(calls, 1);
});
test("every operation calls the fixed Flash endpoint with bounded generation and returns final text only", async () => {
  for (const action of actions) {
    let called = false;
    const run = handler(env, async (url, init) => {
      called = true;
      assert.match(
        String(url),
        /googleapis.com\/v1beta\/models\/gemini-3\.5-flash-lite:generateContent$/,
      );
      assert.equal(
        new Headers(init?.headers).get("x-goog-api-key"),
        env.GEMINI_API_KEY,
      );
      assert.equal(new Headers(init?.headers).get("authorization"), null);
      const data = JSON.parse(String(init?.body));
      assert.equal(data.contents[0].parts[0].text, input.text);
      assert.equal(data.generationConfig.maxOutputTokens, 768);
      assert.equal(data.generationConfig.candidateCount, 1);
      return good();
    });
    const res = await run(req({ ...input, action }));
    assert.ok(called);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control")!, /no-store/);
    assert.deepEqual(await res.json(), { text: "வணக்கம்" });
  }
});
test("rate windows and per-instance budget include retries", async () => {
  let now = 0;
  const run = handler({ ...env, WRITE_DAILY_CAP: "6" }, good, () => now);
  for (let i = 0; i < 5; i++) assert.equal((await run(req())).status, 200);
  assert.equal((await run(req())).status, 429);
  now += 60000;
  assert.equal((await run(req())).status, 200);
  assert.equal((await run(req(input, "192.0.2.2"))).status, 429);
  now += 86400000;
  assert.equal((await run(req())).status, 200);
});
test("blocked, truncated and upstream errors never echo prompts or keys", async () => {
  for (const [code, send] of [
    [
      502,
      async () => {
        throw Error(input.text);
      },
    ],
    [429, async () => new Response(env.GEMINI_API_KEY, { status: 429 })],
    [
      422,
      async () =>
        Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] }),
    ],
  ] as const) {
    const res = await handler(env, send)(req());
    assert.equal(res.status, code);
    assert.doesNotMatch(await res.text(), /Private|secret/);
  }
});
test("provider diagnostics reveal only the status code to an authorized request", async () => {
  for (const providerStatus of [400, 401, 403, 404, 429, 500]) {
    const res = await handler(
      env,
      async () =>
        new Response(
          JSON.stringify({ error: env.GEMINI_API_KEY + input.text }),
          { status: providerStatus },
        ),
    )(req());
    assert.equal(res.status, providerStatus === 429 ? 429 : 502);
    assert.deepEqual(await res.json(), {
      error: providerStatus === 429 ? "limit" : "unavailable",
      providerStatus,
    });
  }
  const malformed = await handler(env, async () =>
    Response.json({ candidates: [{ finishReason: "STOP" }] }),
  )(req());
  assert.equal(malformed.status, 502);
  assert.deepEqual(await malformed.json(), { error: "unavailable" });
});
test("concurrent requests cannot oversubscribe the provider slots", async () => {
  let release!: (r: Response) => void;
  const promise = new Promise<Response>((resolve) => {
    release = resolve;
  });
  const run = handler(env, async () =>
    promise.then((response) => response.clone()),
  );
  const requests = Array.from({ length: 4 }, (_, i) =>
    run(req(input, "192.0.2." + (i + 1))),
  );
  await new Promise((resolve) => setImmediate(resolve));
  try {
    assert.equal((await run(req(input, "192.0.2.8"))).status, 429);
  } finally {
    release(await good());
  }
  assert.deepEqual(
    (await Promise.all(requests)).map((r) => r.status),
    [200, 200, 200, 200],
  );
  assert.equal((await run(req())).status, 200);
});

test("shared quota and store outage fail closed before Gemini", async () => {
  for (const [reserve, expected] of [
    [async () => false, 429],
    [
      async () => {
        throw Error();
      },
      503,
    ],
  ] as const) {
    const run = create(
      env,
      async () => {
        assert.fail("unexpected generation");
      },
      Date.now,
      { ...security, reserve },
    );
    assert.equal((await run(req())).status, expected);
  }
});
