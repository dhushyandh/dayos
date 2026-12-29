# DayOS · Productivity upgrade · December 19, 2026

- Moving a late repeating task now queues a local one-time catch-up while preserving the usual reminder for the next occurrence. Previously overwritten times cannot be inferred. Event offsets landing at the same quiet-hours boundary share one alert per occurrence.
- Planner → Agenda offers one priority-ranked estimated task due through today that fits before the next timed event, local midnight or one hour, whichever comes first. All-day entries are treated as untimed. Suggestions never alter the plan.
- Today → Tasks → Wrap up today collects unfinished tasks due now or earlier for manual completion or rescheduling. Task detail compares estimates with linked focus time. Insights compares week-to-date focus, tasks and habit completion rates with the corresponding full weekdays last week.
- 252 tests passed across 20 suites in Asia/Kolkata after a calendar test timed out under concurrent load. TypeScript, ESLint, storage, SQLCipher, release configuration, alignment fixtures and Android Hermes export passed. No database schema, backup format or OTA configuration changes. Physical Android acceptance remains pending in TESTING.md.

# DayOS · Daily planning and shared notification permission · December 18, 2026

Agenda retains calendar selections and creates events, tasks and habits for that date. Task titles open details, checkboxes change completion, and due-day reminders are on the main editor. Habit names open history separately from logging. The day view reads the relevant habit rules and logs in one query. Goal cards open the exact goal, with allocation presets that require confirmation.

Permission requests now check Android first, share in-flight requests and respect blocked status. Setup, events and alert settings observe the OS grant and refresh on resume. Per-record reminder times and existing muted categories are preserved.

Local verification passed with 220 mobile tests, TypeScript, ESLint, storage, SQLCipher, alignment fixtures and release configuration. No database or backup format changes. Physical Android permission, delivery, layout and interaction checks are pending as documented in TESTING.md. No merge, build or OTA release.

# DayOS · Welcome sign-in candidate · December 18, 2026

One optional Continue with Google action preserves the original setup and restore paths. A proof-bound, encrypted, one-time handoff prefills editable details. Settings connects the owner independently of the Write Assist toggle without changing local profile data. SQLCipher schema, portable archive, biometric controls and OTA configuration are unchanged.

Local verification passed with 209 mobile tests, 14 backend tests, six OAuth tests against disposable Redis, app and backend TypeScript, lint, storage, host SQLCipher and release configuration checks. Welcome was rendered via React Native Web. Google OAuth and Redis configuration, live sign-in, live generation, physical Android acceptance and final CI verification remain pending. No release published.

# DayOS · Google authorization and OTA diagnostics candidate · December 18, 2026

Based on b781f3b2. The candidate replaces manual codes with owner-only Google login for optional Write Assist. It adds SecureStore sessions, server revocation, shared Redis quotas and More → App updates. No change to app.json, SQLite schema, PIN, biometrics or backup format.

Local checks passed with 205 mobile tests, 13 backend tests, both TypeScript checks, ESLint, storage and alignment fixtures, host SQLCipher, Android prebuild checks and Android Hermes export. Five backend tests were also run with disposable Redis. Drizzle 0.45.4 and Zod 4.6.7 removed the two high findings. The app audit still reports 26 moderate findings through glob, minimatch and css-what and their parents. Review compatible Expo and Jest upgrades separately instead of forcing a downgrade. Backend audit reported zero.

Release blocked pending CI, installed APK inspection, EAS preview scope review, server OAuth and Redis configuration, owner sign-in, live Gemini verification and physical Android acceptance. Local prebuild verified the runtime and URL but did not inject an EAS channel. One reported download does not confirm activation. See [diagnosis](TESTING.md#android-update-diagnosis-before-publishing-again). No new OTA, APK or production cutover.

# DayOS · Write Assist free-tier provider follow-up · December 18, 2026

The private production route was enabled after the owner confirmed an unbilled Gemini project. An unauthenticated POST returned 401. The owner's authorized synthetic request returned 502 (upstream status was not exposed by the original service). Switched the backend to the documented Gemini 3.5 Flash-Lite model for lower-latency writing and added numerical upstream status diagnostics to authorized error responses and server logs. No raw provider errors, credentials, prompts or responses are logged. No mobile code, native dependencies, OTA settings or storage formats changed.

Backend TypeScript and all seven isolated backend tests passed, including simulated upstream 400/401/403/404/429/500 and incomplete response handling. A real authenticated generation test and OTA/device checks remain pending. Provider availability depends on the owner's project/key and free-tier eligibility.

# DayOS · Private Write Assist integration · December 18, 2026

Integrated the existing AI branch against the OTA-enabled main checkpoint c5df99e. Preserved native dependencies and lockfile, app.json, eas.json, package/signing configuration, mobile layouts, biometric behavior, DB v10 and archive v9. Added a high-entropy personal access code in Android SecureStore, a constant-time server authorization check before provider calls, an explicit short-text Generate workflow and TS 6 test type configuration. The optional feature remains off by default.

Verified 193 mobile tests (16 suites), six backend tests, 78 targeted alternate-timezone tests, strict app and backend TypeScript, ESLint, release configuration, host SQLite and SQLCipher wrong-key/reopen, alignment fixtures, and Android Hermes export (7.5 MB bundle). Scanned the export for server key variable, provider hostname and provider key header; none found. Offline Expo dependency check reported up-to-date (offline check is limited). No live generation, OTA delivery, signed install or physical-device acceptance was performed. Production AI activation remains gated on code provisioning, edge/provider quotas and a synthetic live check. The API URL is public and may be set via the matching EAS Update environment; never include the access code in the bundle.

# DayOS · Mobile finance and insights · December 18, 2026

Main now includes the floating dock, circular actions, spend calendar, wallet cards, local preference colours and weekly insight cards. No schema, archive, signing or authentication changes.

Passed TypeScript, lint, 174 tests in 14 suites, release and storage checks, alignment fixtures and Android Hermes export. [Android layout run](https://github.com/dhushyandh/dayos/actions/runs/50273535100) started for 5d6ed12. Emulator results are pending at this checkpoint. Physical phone acceptance, visual checks and performance on budget hardware remain open.

# DayOS · Android biometric lock · December 18, 2026

On main, Settings → Privacy, onboarding and the lock screen now show the authentication outcome. Enable and disable require successful verification in Settings. Android enrollment guidance, one prompt at a time, timeout and background cancellation protect against silent failures and stale results. PIN policy and encrypted storage formats are unchanged. The original phone's failure has not been reproduced here.

- Passed TypeScript, lint, 169 Jest tests across 14 suites, release checks, SQLite and alignment fixtures, Android Hermes export and clean native prebuild checks. Expo autolinking resolved LocalAuthenticationModule. The generated ReactActivity inherits FragmentActivity through AppCompatActivity and the manifest includes both biometric permissions.
- Automated biometric tests use simulated native responses. Physical acceptance remains open for enrollment, enable, cancellation, disable, background lock, cold-start unlock, PIN fallback and a same-signer upgrade. Follow docs/TESTING.md before release.

[GitHub Actions run 50269428872](https://github.com/dhushyandh/dayos/actions/runs/50269428872) built [DayOS-Biometric-QA](https://github.com/dhushyandh/dayos/actions/runs/50269428872/artifacts/17215996480) at d05ce2a for ARM phones after provisioning the required NDK and CMake. Artifact expires December 25. Package in.dayos.personal.biometricqa, version code 3, disposable QA signer. Signature, permissions, ZIP alignment and 30 native library alignment checks passed. Keep the original installation intact. APK SHA-256 after extraction is `3faa8e0e2e19516cb4daf7ce6d4976b4d5481f7b04555ea09053bd6f1b0f68ce`.

# DayOS · Optional Write Assist · December 18, 2026

The productivity candidate passed 159 tests, TypeScript, lint and storage checks. GitHub main fast-forwarded to f509879 without conflicts. The Write Assist branch feat/ai-write-assist starts at this checkpoint. Keep AI changes separate pending live and physical verification.

- Added a Vercel-ready backend with a server-only Gemini Flash key, strict input allowlists, token and concurrency bounds, timeouts and per-instance limits. See [deployment safeguards](../backend/README.md) for the shared firewall and spending controls required before activation.
- Added opt-in language and tone preferences under General, a selection-based sparkle control, explicit send and regeneration consent, and an editable request with preview and deliberate application. Supported areas include profile, notes, unlocked journal, tasks, projects, client messages and career correspondence. No migration, archive format change, cloud storage or registration was added.
- Verified 172 mobile tests in 14 suites and five backend tests, strict TypeScript, ESLint, SQLite storage, host SQLCipher wrong-key refusal and reopen, release configuration, shell syntax, alignment fixtures and clean Android prebuild. React Native selection and consent tests used 320, 360, 390 and 430 dp at 140% font scale. Android Hermes export succeeded. A string scan of the exported files found no test secret, server key variable, Gemini host or provider key header. This check covers the JS export only.
- Gemini and Vercel deployment remain unverified. The test suites isolate the provider transport. No API key or deployed endpoint was configured. Signed build preflight reported missing Android platform 37. No physical device was tested. [Device checks](TESTING.md#write-assist-release-checks) remain required. Preserve the December 24 release target and prioritize qualification of the offline main checkpoint.

# DayOS · Day 4 productivity review · December 18, 2026

Branch `feat/productivity-release` uses Expo 58.1.4, React Native 0.88.2 and React 19.3.0. The December 24 target remains gated on signed physical Android acceptance. Leave main unchanged pending review.

- Today opens overdue review. Planner and Insights open the same Overdue, Inbox and next-seven-day lists. Move one or several open tasks, see checklist progress, or sort same-date work by priority. Manual order stays available.
- Recurring completion creates only the next future occurrence, retaining actual history, calendar anchors and undo protection. The quick task field supports Inbox, Today, Tomorrow and a prefilled editor. Saved note checklists and event follow-ups open linked task drafts.
- Task and project details show focus time. Project attribution is captured at session start. Existing timer recovery and daily segment math passed midnight, pause and restart cases. Focus search renders links in batches. Overdue counts avoid loading the entire backlog. Future reminder reads are bounded and a failed schedule no longer blocks later jobs.
- Reviewed Today, agenda, calendar, habits, focus, weekly metrics and reminder paths. Habit scheduling and historical logs remain unchanged. No changes to migrations, financial calculations, database v10 or portable format v9.

Passed strict TypeScript, lint, 159 Jest tests across 13 suites in Asia/Kolkata and 53 targeted reruns in America/New_York. Passed host SQLite and SQLCipher checks, alignment fixtures, release guard, shell syntax, offline Expo dependency check, clean Android prebuild configuration and Hermes export. The four-width component checks exercise selected controls at 140% text. No device rendering, native compilation, signing, installation, OS alert delivery or hardware performance result is implied. See [qualification checklist](TESTING.md#december-18-productivity-qualification).

# DayOS · Translucent child pages · December 17, 2026

Branch feat/frosted-pages from 2bf28f6. A child page softens the immediate parent and keeps controls sharp. Deeper pages retain state with display disabled. Security, privacy, backup, storage, journal and profile flows retain opaque backgrounds. Android versions before API 31 use solid colors.

Verified 140 tests in 13 suites, TypeScript, ESLint and Android Hermes export. Browser checks covered light and dark child pages, inactive controls, accessibility tree and returning from Goal details through Savings to Today. Device rendering, performance and TalkBack remain unverified.

# DayOS · Date entry and dropdowns · December 17, 2026

Branch feat/date-controls from e802920. Date fields display DD-MM-YYYY, insert separators after day and month, and provide calendar selection, Today and Clear. Full dates continue to use ISO in application data. Replaced long account, project, repeat and category choice rows with dropdowns. Lists over seven options include search.

Verified 139 tests in 12 suites, TypeScript, lint and the Android Hermes export. The mobile browser rendered 24-, 24-12- and 24-12-2026 during sequential typing. Verified date and category selection, plus the seven-column calendar at 320 px. Android keyboard and screen-reader acceptance remain pending.

# DayOS · Mobile controls and form layouts · December 17, 2026

Branch feat/editor-design from 84913db. Updated shared buttons, fields, option rows and choice groups. Regrouped task, event, account, profile, appearance and general settings forms. Expense and transfer editors use dedicated account, category and payment steps. Goal cards separate progress from the next action. No data migrations or dependency changes.

Browser checks covered 320, 390 and 392 px widths. The 320 px priority grid now uses two equal columns. In dark mode a sample amount survived category and payment changes. A new SQLite-backed test checks the saved category, payment method and integer amount. Verified 135 tests in 11 suites, TypeScript, lint and Android Hermes export. Physical Android keyboard, enlarged fonts, TalkBack and signing checks remain open for December 24.

# DayOS · Full-screen workflows · December 17, 2026

Branch feat/page-navigation from 7ac38c8. Replaced the shared modal with full-screen pages and persistent Back controls. Quick add groups actions by purpose. Finance tools, goal and plan management, task and project details, habits, profile editing and notebook search open pages. Task, event and transaction options share the original editor draft. Brief filters stay inline. Destructive choices, authentication, conflicts and failures still receive explicit attention. No migrations or dependency changes.

Verified 134 tests across 11 suites, TypeScript, ESLint, SQLite, host SQLCipher and Android Hermes export. Browser preview checks used sample records at 320, 390 and 392 pixels. A task retained its title after returning from options, then saved to Today. The December 24 target remains subject to the signed build and device checks in PRODUCTION_AUDIT.md.

# DayOS · Notes and More · December 16, 2026

Branch feat/notebook-more from 8f7d9e5. Notes now has a notebook, journal and dedicated archive. The header magnifier opens universal search. Use the notebook search field for local results and the sliders for folders, favourites and trash. The card icon toggles pinning. Checklist and pin edits read the full record and check the revision before writing to protect longer notes. Archive and trash restore remain separate. More uses the local profile, illustrated header, routine shortcuts and grouped settings and support links. No database or archive migrations.

Verified 129 tests in ten suites, TypeScript, lint, host SQLite and SQLCipher checks and Android Hermes export. Browser QA covered Notes and More at 390 and 392 pixels and compact controls at 320 pixels, including checklist changes, pin filtering, archive recovery, profile and appearance navigation. Preview records are disposable. Android hardware acceptance and release signing remain open for December 24.

# DayOS · Responsive mobile UI · December 16, 2026

Branch feat/mobile-workspaces from ca9104e. Today uses one column below 680 logical pixels and at larger text scales. A shared balance panel uses current account totals and the selected month's report. The four main actions stay near the top. Quick add is beside the tabs so it cannot cover edit buttons or priorities. Goal creation is in Quick add.

Finance opens with category spending, recent entries and savings. The month control changes the report period. Net refunds stay in the cash flow totals and only positive categories occupy the chart. The receipt button displays a selected image during manual expense entry. No OCR, attachment storage or schema changes. Planner opens on a selectable week with timed events, dated tasks and upcoming alerts. The full calendar, task filters and projects remain available.

Verified strict TypeScript, lint, 127 tests across ten suites, host SQLite and SQLCipher checks and Android Hermes export. Browser preview with sample data checked at 320, 390 and 430 pixels, including day selection, month changes, task completion, quick add and dark Finance. Native safe areas, system text scaling, receipt selection and hardware testing remain open. Android SDK acceptance and signing are still outstanding for the December 24 target.

# DayOS · Today dashboard · December 15, 2026

Branch feat/today-dashboard from e8e39c7. The default Planner + Finance dashboard now has an illustrated greeting, active account total, monthly income and net expenses, six shortcuts, a schedule, task checklist, savings, habits, focus timer and upcoming alerts. The eye toggles the stored balance preference. Use a heading to open its detail panel. Saved widget selections and ordering take precedence. The dashboard stacks below 350 logical pixels or with larger system text. The demo uses disposable examples. No changes to database schema, backups or profile records.

Verified 124 Jest tests in nine suites, strict TypeScript, lint, storage and host SQLCipher checks and Android Hermes export. Browser checks covered mobile and wide layouts, masking, updating habits and tasks, starting and pausing focus, and opening goal creation. Check native typography, screen reader navigation, edge insets and reminders on hardware. Android SDK licensing, device acceptance and release signing remain open for December 24.

# DayOS · Brand update · December 15, 2026

Branch feat/dayos-brand from 8076140. Daybreak now identifies the launcher, adaptive mask, splash, notification, onboarding and store graphic. Appearance includes six in-app logo choices with automatic light and dark variants. The optional logo field in installation-local preferences defaults to Daybreak for older profiles. No change to application ID, database schema or portable backup format.

Strict TypeScript, lint, 122 tests across nine suites, host SQLCipher, Android prebuild configuration and Android Hermes export passed. Browser checks covered each selection, light and dark rendering and reopening the picker. Android resource generation and host tests are separate from physical verification. Confirm launcher masks, splash tint and notification visibility on hardware. The Android SDK, signing and physical acceptance gates below remain open.

# DayOS · Production readiness follow-up

December 15, 2026. Branch feat/production-readiness from aa651b1. The roadmap target remains December 24 with a December 23 implementation cutoff. No remote, release tag, merge, Play submission or signed binary.

## Implemented

- Wrote docs/PRODUCTION_AUDIT.md before implementation. See its P0–P3 inventory for unfinished workflows.
- Added Android branding, profile management, activity summaries, settings groups, reminders and history controls, savings goal editing and deletion, private diagnostics, help, app recovery UI, Android confirmations and direct library notices.
- Added local database migration 10. Preserved in.dayos.personal, dayos.db, the schema 9 portable table set and 8 MiB archive boundary. Added attachment preflight, bounded queries and filtered JSON capture.
- Configured API 36, added adaptive icon, splash, notification and release checks, and prepared draft store materials and browser QA evidence under docs/store.

## Evidence

- TypeScript and ESLint passed. 121 tests in nine suites passed in both Asia/Kolkata and America/New_York, including seven new regression cases. Host storage and SQLCipher 4.12 migration through version 10, wrong-key rejection and reopen passed.
- Expo Android prebuild, generated configuration checks, Bash syntax, alignment parser fixtures and Android Hermes export passed. Bundle size was 7.46 MB. No APK size or native speed result is available.
- Browser smoke checks covered all tabs and settings groups, profile persistence across reopening and a funded savings goal edit. The preview harness uses disposable records and substitute device APIs outside Android source. No full per-button, TalkBack, native notification, lock, file-provider or device acceptance claim.

## Decision

Release blocked and deadline at risk. The release command stopped at missing platform 36. No license was accepted. Production signing credentials and a physical device were unavailable. Complete the hardware matrix in TESTING.md, close open P0/P1 findings, supply publisher identity and contact, review legal and store copy, and verify the exact signed binary before distribution. No mock records were added to Android.

### December 18 — explicit testing data and local workspace clearing

- More → General → Sample data is an opt-in empty-workspace action. Adds labeled, date-relative fictional accounts, transaction history, categories, budgets, savings allocations, subscriptions, bills and debts; tasks, checklist/recurrence states, projects, events, notes, attachments, journal, habit logs, focus history and professional work records. Sample data has no automatic posting or record reminders and is never loaded on startup. Existing workspaces and duplicate loads are refused.
- More → Storage → Clear data requires typing CLEAR and verifying a protected journal. The deletion is transactional across all record/relationship tables and FTS, resets record-specific account preferences and cancels scheduled/delivered notifications through a serialized maintenance queue. Preserves profile, avatar, installation preferences, lock and encryption keys, Google session and backups. It is logical deletion, not a secure erase or storage-size reduction.
- Combined branch local verification: 230 mobile tests (20 suites, including 10 new data-management tests), TypeScript and ESLint, 14 backend tests and backend TypeScript, host storage/SQLCipher, release/alignment checks passed. No app or backend deployment, APK or OTA publishing; native cancellation, Google OAuth/Redis and authenticated Gemini, OTA activation and physical Android testing remain pending. Owner approved merging the source changes after automated checks with those release limitations. See TESTING.md for disposable-device scenarios.

### December 19 — Today, overdue recovery and reminders

- Quick capture defaults to Today. Tomorrow and Inbox stay available. The default dashboard picks up new activity independently of the original module selection. Custom widget choices still win and can be changed from Today. Agenda, tasks, active habits, savings and reminder lists support additional rows in place. In-app reminders resolve related record names. Android notification text stays generic.
- Weekly review starts with overdue work, then prioritizes unscheduled tasks. Counts cover open tasks, including undated work outside Inbox status. Select shown tasks or long-press, then choose today, tomorrow or a date. Moving a repeating task resets its anchor. Rescheduling keeps any future alert time and shifts elapsed times to a valid suggestion. If no slot fits, the batch rolls back.
- New or changed task reminders and single-event alerts reject elapsed times. Editing unrelated fields after a reminder fired remains possible. Repeating calendar events can retain past starts for future occurrences.
- Kept opt-in Sample data, storage, SQLCipher and backup formats unchanged. Local checks passed for 236 mobile tests across 20 suites in Asia/Kolkata, TypeScript, ESLint, host storage and SQLCipher, release configuration and alignment fixtures. The affected 25-test suite passed again after import cleanup. Signed physical Android testing remains pending per TESTING.md. No APK or OTA published.

### December 19 — App lock preferences and unlock screens

- Security & privacy shows independent PIN and biometric states and actions. PIN removal requires the current PIN. Biometric changes require Android verification. Both off removes the app gate. The separate journal lock is unchanged.
- Existing timeout choices remain in effect. The new Only on launch setting requires verification and skips background locking while the process survives. A fresh process still checks either configured method. The preference lives in local settings, outside portable backups. No migration, native dependency or OTA configuration change.
- Centered light/dark unlock card with one active method, explicit switching, hidden PIN input, inline errors and clearing when leaving. The native biometric prompt remains system-managed.
- Passed 239 mobile tests, TypeScript, ESLint, host storage, SQLCipher, release configuration and Android Hermes export. Physical Android authentication, lifecycle and visual checks remain pending in TESTING.md.

### December 19 — Notes, Profile, Workspace, Notifications and Search

- Redesigned notebook tabs, filters, previews and tags. Added a centered profile cover, contact rows, activity tiles and picker feedback directly beside the photo control. The local picker accepts device-readable images up to 10 MiB. It preserves original bytes and keeps photos outside portable archives.
- Workspace uses section tiles, status and detail rows and grouped forms. Search has compact filters, grouped results and hidden transaction detail when balances are private. Upcoming alerts and notification history now use record names, independent time and status lines, local date headings, pagination and unread filtering.
- 243 tests across 20 mobile suites passed in Asia/Kolkata. TypeScript, lint, storage, SQLCipher, release configuration and alignment fixtures passed. Physical Android image-provider, memory, rendering and accessibility checks remain pending in TESTING.md. No new native dependency, migration or OTA publish.

### December 29 — Glass theme and daily shortcuts

- Bundled sunrise and night artwork, blurred image layers, translucent panels, shared tab styling and Today shortcuts. No native dependency, account requirement, migration or change to the encrypted backup format.
- New personal expenses require a purpose or category. Suggestions reuse recent details for the selected account. Today prioritizes urgent tasks and shows overall monthly budget usage when balances are visible. Quick capture carries priority into Details. The journal starts with a daily reflection.
- Alarm creates a one-minute calendar reminder with an at-start alert, existing repeat rules and snooze. Habit alerts have time presets. Foreground, scheduled, budget and test notifications request the system sound. Android channel preferences still apply. Alarm delivery can be delayed and does not ring continuously.
- Passed 255 tests across 20 suites in Asia/Kolkata, TypeScript, ESLint, SQLite, SQLCipher, release configuration, alignment fixtures and Android Hermes export including both artwork files. Expo dependency check used offline metadata.
- Pending on signed Android hardware. Review both themes at 320–430 dp and large fonts, verify expense history and journal after offline restart, then test new and existing channels with notifications allowed, muted, locked, snoozed and deferred through quiet hours. Check habit completion cancellation and each budget threshold. No APK or OTA published.
