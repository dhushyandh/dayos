import { read } from "./body.ts";
import {
  CompactEncrypt,
  compactDecrypt,
  createRemoteJWKSet,
  jwtVerify,
  type JWTPayload,
} from "jose";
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
    "Unable to authorize Google sign-in. Return to DayOS and try again.",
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
// The one-time ticket is never persisted in plaintext. Its random bytes seal
// the optional profile handoff until the original device proves possession.
const ticketKey = (ticket: string) => Buffer.from(ticket, "base64url");
async function google(
  code: string,
  verifier: string,
  env: NodeJS.ProcessEnv,
  profile: boolean,
  nonce: string,
) {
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
  const { id_token, access_token } = await res.json();
  const claims = (
    await jwtVerify(id_token, keys, {
      algorithms: ["RS256"],
      issuer: ["accounts.google.com", "https://accounts.google.com"],
      audience: env.GOOGLE_CLIENT_ID!,
      requiredClaims: ["exp", "iat", "sub", "nonce"],
      maxTokenAge: "10m",
    })
  ).payload;
  if (profile && !claims.name && access_token && allowed(claims, nonce, env)) {
    try {
      const info = await fetch(
        "https://openidconnect.googleapis.com/v1/userinfo",
        {
          headers: { Authorization: "Bearer " + access_token },
          redirect: "error",
          signal: AbortSignal.timeout(4000),
        },
      );
      if (info.ok) {
        const user = await info.json();
        if (user.sub === claims.sub && typeof user.name === "string")
          claims.name = user.name;
      }
    } catch {
      /* Optional display name. The owner can enter one manually. */
    }
  }
  return claims;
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
        const challenge = q.get("challenge"),
          profile = q.get("purpose") === "setup";
        if (!challenge || !/^[a-f0-9]{64}$/.test(challenge)) return fail(400);
        const nonce = random(),
          state = random(),
          cookie = random(),
          verifier = random();
        await db(
          "SET",
          "dayos:oauth:" + hash(state + cookie),
          JSON.stringify({ nonce, challenge, verifier, profile }),
          "EX",
          300,
        );
        const params = new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID,
          scope: profile ? "openid email profile" : "openid email",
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
        const { nonce, challenge, verifier, profile } = JSON.parse(raw);
        const claims = await exchange(code, verifier, env, profile, nonce);
        if (!allowed(claims, nonce, env)) return fail();
        const ticket = random();
        const handoff = {
          owner: owner(env),
          profile: profile
            ? {
                name:
                  typeof claims.name === "string"
                    ? claims.name.trim().slice(0, 48)
                    : "",
                email: claims.email,
              }
            : undefined,
        };
        const sealed = await new CompactEncrypt(
          new TextEncoder().encode(JSON.stringify(handoff)),
        )
          .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
          .encrypt(ticketKey(ticket));
        await db(
          "SET",
          "dayos:ticket:" + hash(ticket + challenge),
          sealed,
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
        if (typeof approved !== "string") return fail(401);
        const { plaintext } = await compactDecrypt(
          approved,
          ticketKey(body.ticket),
          {
            keyManagementAlgorithms: ["dir"],
            contentEncryptionAlgorithms: ["A256GCM"],
          },
        );
        const handoff = JSON.parse(new TextDecoder().decode(plaintext));
        if (handoff.owner !== owner(env)) return fail(401);
        return Response.json(
          { ...(await session.issue()), profile: handoff.profile },
          { headers },
        );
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
