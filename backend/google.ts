import { read } from "./body.ts";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { createHash } from "node:crypto";
import {
  random,
  hash,
  valid,
  owner,
  redis,
  sessions,
  within,
  type Store,
} from "./session.ts";
const callback =
  "https://dayos-write-assist.vercel.app/api/auth/google/callback";
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const headers = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const fail = (status = 403) =>
  new Response(
    "Unable to authorize Write Assist. Return to DayOS and try again.",
    { status, headers },
  );
function redirect(location: string, cookie: string) {
  return new Response(null, {
    status: 302,
    headers: {
      ...headers,
      location,
      "set-cookie":
        "__Host-dayos=" +
        cookie +
        "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
        (cookie ? 300 : 0),
    },
  });
}
export function allowed(p: JWTPayload, nonce: string, env: NodeJS.ProcessEnv) {
  return (
    !!p.sub &&
    p.nonce === nonce &&
    p.email_verified === true &&
    typeof p.email === "string" &&
    p.email.toLowerCase() === env.GOOGLE_OWNER_EMAIL?.trim().toLowerCase() &&
    (!env.GOOGLE_OWNER_SUB || env.GOOGLE_OWNER_SUB === p.sub) &&
    (!p.azp || p.azp === env.GOOGLE_CLIENT_ID)
  );
}
async function google(code: string, verifier: string, env: NodeJS.ProcessEnv) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(9000),
    body: new URLSearchParams({
      code,
      code_verifier: verifier,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: callback,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw Error("Authorization failed");
  const { id_token } = await res.json();
  return (
    await jwtVerify(id_token, keys, {
      algorithms: ["RS256"],
      issuer: ["accounts.google.com", "https://accounts.google.com"],
      audience: env.GOOGLE_CLIENT_ID!,
      requiredClaims: ["exp", "iat", "sub", "nonce"],
      maxTokenAge: "10m",
    })
  ).payload;
}
export function auth(
  env: NodeJS.ProcessEnv,
  db: Store = redis(env),
  exchange = google,
) {
  const session = sessions(env, db);
  return async (req: Request) => {
    try {
      const { pathname, searchParams: q } = new URL(req.url);
      if (
        !env.GOOGLE_CLIENT_ID ||
        !env.GOOGLE_CLIENT_SECRET ||
        !env.GOOGLE_OWNER_EMAIL
      )
        return fail(503);
      const ip = req.headers
        .get("x-vercel-forwarded-for")
        ?.split(",")[0]
        ?.trim();
      if (!ip) return fail();
      if (!(await within(db, "auth:" + hash(ip), 60, 24))) return fail(429);
      if (pathname === "/api/auth/google/start" && req.method === "GET") {
        const challenge = q.get("challenge");
        if (!challenge || !/^[a-f0-9]{64}$/.test(challenge)) return fail(400);
        const nonce = random(),
          state = random(),
          cookie = random(),
          verifier = random();
        await db(
          "SET",
          "dayos:oauth:" + hash(state + cookie),
          JSON.stringify({ nonce, challenge, verifier }),
          "EX",
          300,
        );
        const params = new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID,
          scope: "openid email",
          redirect_uri: callback,
          response_type: "code",
          state,
          nonce,
          code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
          code_challenge_method: "S256",
          prompt: "select_account",
        });
        return redirect(
          "https://accounts.google.com/o/oauth2/v2/auth?" + params,
          cookie,
        );
      }
      if (pathname === "/api/auth/google/callback" && req.method === "GET") {
        const state = q.get("state"),
          code = q.get("code"),
          cookie = req.headers
            .get("cookie")
            ?.match(/(?:^|;\s*)__Host-dayos=([\w-]{43})(?:;|$)/)?.[1];
        if (!valid(state) || !valid(cookie)) return fail();
        const raw = await db("GETDEL", "dayos:oauth:" + hash(state + cookie));
        if (typeof raw !== "string" || !code || code.length > 4096)
          return fail();
        const { nonce, challenge, verifier } = JSON.parse(raw);
        const claims = await exchange(code, verifier, env);
        if (!allowed(claims, nonce, env)) return fail();
        const ticket = random();
        await db(
          "SET",
          "dayos:ticket:" + hash(ticket + challenge),
          owner(env),
          "EX",
          90,
        );
        return redirect("dayos://ai-return?ticket=" + ticket, "");
      }
      if (pathname !== "/api/auth/session" || req.method !== "POST")
        return fail(405);
      if (
        req.headers.has("content-encoding") ||
        req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
          "application/json" ||
        Number(req.headers.get("content-length")) > 1024
      )
        return fail(400);
      const body = (await read(req, 1024).catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (
        body?.action === "exchange" &&
        valid(body.ticket) &&
        typeof body.proof === "string" &&
        /^[a-f0-9]{64}$/.test(body.proof)
      ) {
        const approved = await db(
          "GETDEL",
          "dayos:ticket:" + hash(body.ticket + hash(body.proof)),
        );
        if (approved !== owner(env)) return fail(401);
        return Response.json(await session.issue(), { headers });
      }
      if (
        (body?.action === "refresh" || body?.action === "logout") &&
        typeof body.refresh === "string"
      ) {
        const next = await session.rotate(
          body.refresh,
          body.action === "logout",
        );
        return next ? Response.json(next, { headers }) : fail(401);
      }
      return fail(400);
    } catch {
      return fail(503);
    }
  };
}
