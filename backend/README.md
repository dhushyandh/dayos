# DayOS Write Assist service

This directory is the complete Vercel project. It has one Node.js 24 function, no runtime dependencies, no cloud database and no sign-in flow. The mobile bundle imports only the public types and allowlists in contract.ts.

## Configure a private verification deployment

1. Select this Git repository and the Write Assist branch in Vercel. Set Root Directory to `backend`, use the Other framework preset, and leave the build command and output directory at their defaults. Use Node 24. Run `npm ci && npm run typecheck && npm test` here before deploying.
2. Use a separate Google project with access to Gemini Flash. Restrict the key to the Generative Language API. Place `GEMINI_API_KEY` only in Vercel's sensitive server environment. Keep preview and production keys separate. Never place a key or a Vercel protection bypass token in the mobile app.
3. Set `WRITE_DAILY_CAP` to an integer between 1 and 1000. Leave `WRITE_ENABLED` unset until traffic and spending controls are in place. The disabled endpoint returns 503. Set it to `true` and deploy to enable requests. Disable and redeploy or revoke the key to stop upstream traffic.
4. Apply Vercel Firewall limits on POST /api/write across instances, including per-source throttling and a total traffic ceiling. Restrict access to the verification audience before testing. Set provider-side quotas and enforce a project spending ceiling. If no enforceable spending limit is available, keep paid public access disabled. Check data handling and retention settings before using real journal or client text.
5. Set only `EXPO_PUBLIC_WRITE_URL=https://YOUR-HOST/api/write` in the mobile build environment. Use the final HTTPS host without redirects, credentials or query parameters. Rebuild the app when this URL changes. The URL is public. Do not rely on it as an authentication secret.

## Limits and trust boundary

The service accepts uncompressed JSON up to 16,000 bytes and 2,400 UTF-16 text units. It only accepts text, action, context, tone and language. The upstream URL, model, single candidate, 768 output tokens and 18-second timeout are fixed. It never enables tools. Incomplete, blocked or empty output is rejected. Client submissions have a 22-second timeout. Cancellation discards the result but cannot recall text already transmitted or guarantee a billing reversal.

The function uses Vercel's x-vercel-forwarded-for header. Serve it behind Vercel's trusted ingress only. Each warm instance allows five attempts per IP per UTC minute, four concurrent provider requests and WRITE_DAILY_CAP attempts per UTC day. It temporarily holds hashed addresses, never the text in its counters. Counters reset on cold starts and do not coordinate between instances. They cannot enforce a global budget. Treat any public deployment as an anonymous API that can be called outside DayOS. The server cannot verify a client's consent screen.

The function does not log text, results, credentials or upstream errors. Disable request-body capture in any infrastructure and monitoring integrations. Review provider logs and retention separately. No endpoint is deployed by this repository's test workflow.

## Verification

Use synthetic, non-sensitive text for a live check after access and cost approval. From the app, select a short passage, choose Translate and Tamil, review the exact request, and press Send to Gemini. Confirm the response is in Tamil and contains no adjacent text. Cancel, repeat, regenerate, then accept. Check the other eight actions and English output. Verify 429 and 503 handling, firewall enforcement across instances, and that routine offline work makes no calls. Unit tests use isolated test responses and never spend quota.
