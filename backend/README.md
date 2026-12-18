# DayOS Write Assist service

Use Vercel's Other preset with Root Directory `backend` and Node 24. Run `npm ci && npm run typecheck && npm test` here. The app only imports the public contract. Neither local editing nor unlocking the database requires an account.

## Configure before cutover

1. Create a Google **Web application** OAuth client with the exact redirect URI `https://dayos-write-assist.vercel.app/api/auth/google/callback`. Configure the owner as a test user if applicable. Only openid and email are requested. Put GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and the single GOOGLE_OWNER_EMAIL in Vercel. Optionally pin GOOGLE_OWNER_SUB to the verified subject. Never derive owner access from the first sign-in.
2. Use a dedicated persistent Upstash Redis database with a writable REST token, eviction disabled and sufficient quota. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Vercel. Keep staging isolated. Test a staging build only with a separately registered callback and matching trusted origin in backend/google.ts and src/core/aiSession.ts. Random preview domains cannot handle the production callback.
3. Keep GEMINI_API_KEY server-side, restricted to the Generative Language API. Set WRITE_DAILY_CAP to an integer from 1 to 1000. Keep WRITE_ENABLED off until ingress, free-tier limits, identity and store checks pass. Set it to true and redeploy for an authorized generation check. Disable and redeploy or revoke the Gemini key to halt generation. Keep billing disabled unless separately approved. The new service ignores WRITE_ACCESS_CODE. Retire that variable after retiring legacy deployments. Older code-based clients lose generation at cutover. Coordinate the client rollout first.
4. Set only EXPO_PUBLIC_WRITE_URL=https://dayos-write-assist.vercel.app/api/write for the client. Never send credentials via Expo variables, diagnostics, screenshot or chat. Disable logging of query strings, cookies, Authorization headers, bodies and responses in monitoring. Review provider retention and regional processing before using personal content.

## Authentication and limits

The system browser starts Google authorization with PKCE, state, a browser-bound secure cookie and nonce (five minutes). The backend verifies Google's signed ID token, audience, issuer, age, nonce and verified owner. A single-use ticket returns through dayos://ai-return. It expires in 90 seconds and requires the original device proof. No Google refresh token is requested. SecureStore holds the DayOS token pair. Redis stores token hashes, a hashed owner binding and deadlines. Access lasts 15 minutes. Refresh replaces both credentials atomically within a fixed 30-day lifetime. Expiration or a lost rotation response can require sign-in again.

Online sign-out deletes that server session. Offline sign-out removes local credentials but cannot confirm server deletion. To revoke a lost device immediately, delete its dayos:session: record, or all keys under that prefix for all devices in the dedicated database. Do not flush shared stores. A changed owner binding rejects prior sessions. Never use a request body to select the owner.

Use Vercel trusted ingress and firewall throttling on both auth and write paths. The auth limit is 24 attempts per hashed IP per 60 seconds. Write limits include five attempts per IP per minute and four concurrent provider calls per instance. Redis also reserves a shared slot before every Gemini attempt across instances per UTC day, including failed attempts. Storage failure prevents generation. Request text is limited to 2,400 characters and output to 768 tokens. Only numerical upstream status and fixed diagnostics may be logged.

## Release gate

Validate missing, former manual and revoked credentials, non-owner denial, Google cancellation, refresh, replay, sign-out and store failure without provider calls. Verify the shared quota across instances. With explicit quota approval, translate a short synthetic sentence to Tamil and confirm preview and manual acceptance. For a 502 inspect only authorized providerStatus and project model access. Do not send device records. Automated tests do not contact Google. To exercise the actual Lua commands, set DAYOS_TEST_REDIS_PORT to a disposable loopback Redis port with redis-cli installed and run the OAuth tests.
