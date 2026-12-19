# Verification

Run commands from the project root. See PROGRESS.md for observed results.

| Command | Coverage |
| --- | --- |
| npm ci --dry-run | Lockfile consistency |
| npx expo install --check | Expo package compatibility |
| npm run typecheck | Strict TypeScript |
| npm run lint | Expo ESLint rules |
| npm test | Money boundaries, invalid formats, profile validation, setup, optional skips and theme/module selection with mocked native services |
| python tests/storage.py | Host SQLite version 1 DDL, WAL, rollback, FK, FTS triggers, persistence and integrity |
| python tests/cipher.py | Optional host test with sqlcipher3-binary 0.6.0 installed. Wrong-key errors in the log are expected. |
| npx expo prebuild -p android --no-install | Generate native project. Check expo.sqlite.useSQLCipher and expo.sqlite.enableFTS in android/gradle.properties. |
| npx expo export -p android | Hermes JS and asset bundling |

The screenshots in previews use React Native Web with substituted device APIs, safe area and sunrise icon. They test layout and cropping at 320×640 and 390×844. They cannot establish Android rendering or security.

## Required device tests

1. Install a development client on a disposable Android device and connect Metro. Run maestro test tests/onboarding.yaml on a fresh install. Repeat with notification denial, enrollment cancellation, a signed opening amount and system dark mode.
2. Check all tabs, hardware back, keyboard, large text, TalkBack, small screens and insets. Create a task and note, toggle the task and restart. Check local midnight rollover.
3. Verify saved preferences and profile survive process death. Check lock after backgrounding, cold launch, denied unlock, enrollment changes, modal privacy and recent-app snapshots.
4. Inspect a test database offline. Confirm ordinary SQLite and wrong keys cannot read it. Simulate key loss and failed migration without touching real data. Confirm no reset.
5. Install a bundled internal build and repeat startup, task capture and navigation in airplane mode. Later test scheduled notification delivery, backup recovery and release installation separately.

## Day 2 regression checks

Use Node 22.14 or newer with node:sqlite available. npm test includes tests/finance.test.ts, which executes the app migration SQL and repository functions through a synchronous SQLite adapter. It covers upgrade preservation, transfer creation, editing, reversal, invalid destinations, foreign-key failure, archive and restore, rename, categories, refunds, signed corrections, history search and date filters, budget replacement, duplicates, exact large totals and invalid input. The SQLCipher script now upgrades an encrypted version 1 file with an existing account, writes an expense and checks its posting on reopen.

A local web rendering harness exercised the finance components with synthetic fixtures in temporary in-memory SQLite, substituted device APIs and two viewports. This harness is outside the application. To repeat the core workflow on Android with disposable data, follow these steps.

1. Start with a bank account holding INR 10,000 and cash holding INR 550. Add INR 12,000 income and two expenses of INR 550 and INR 180. Check INR 21,820 active balance.
2. Add INR 16.55 to Food. Duplicate the INR 180 expense from History. Confirm monthly spending becomes INR 926.55.
3. Transfer INR 100 from bank to cash. Check cash reaches INR 650, total remains INR 21,623.45 and spending remains INR 926.55.
4. Search account history, edit and delete a transfer, check both accounts and relaunch offline. Verify both cancel and confirm paths.
5. Set a monthly overall limit of INR 500. Confirm INR 426.55 over budget. Add a category-specific limit, post a refund to that category and check both limits.
6. Install over a version 1 test database. Verify onboarding does not repeat, then inspect profile, account identifiers, original notes, FTS search, task state and opening balances.

## Day 3 regression checks

tests/planning.test.ts runs the actual SQL and planning functions against temporary Node SQLite databases. It verifies preservation of a pre-existing v2 budget, goal allocation limits, withdrawal and estimates, month-end anchoring, duplicate prevention, transactional rollback, archived and paused accounts, partial and full debt settlement, undo, overlapping budget dates, rollover, daily analytics and alert claims. The Expo notification adapter is mocked for scheduling, cancellation and retry tests. tests/cipher.py runs versions 1–3 on an encrypted host database and verifies old account and ledger data after reopening.

The temporary web harness used synthetic records at 390×844 in light mode and 320×640 in dark mode. It covered goal creation, contribution, subscription costs, debt setup, a seven-day budget, upcoming payments and the prior finance regression workflow. Native confirmations and OS services were outside that harness.

### Before Android acceptance

1. Upgrade a populated v2 test database, reopen offline and compare profile, opening balances, transfers, category budgets, notes and FTS.
2. Set a goal, contribute, withdraw, then spend from its linked account and check the allocation warning. Verify that allocations never move the account balance.
3. Test reminder denial and grant, schedule a due date, pause or settle the plan, and inspect removal of only its notifications. Test local 09:00 delivery while locked, in the foreground, after reboot and after a time-zone change.
4. Reopen after missed cycles. Verify one posting per due date. Undo the last payment, inspect its paused state, then test borrowing and lending in both directions.
5. Cross each enabled budget threshold repeatedly, including after refunds and relaunch. Check notification privacy and duplicate suppression. Verify rollover preserves an existing next-month limit.

## Day 4

Run tests/tasks.test.ts through npm test. Check recurrence boundaries, atomic bulk operations, stale undo, task links, completion, progress and reminder jobs. Run tests/cipher.py with host SQLCipher to verify encrypted migration, task identity and note search.

The isolated React Native Web review used 390×844 light and 320×640 dark, synthetic fixtures, in-memory SQL and native substitutes. Create a freelance project, add a high-priority weekly task with labels and a step, check the step, complete, verify 1 of 2, undo and verify 0 of 1. Complete a separate task and verify history and checklist search. Screenshots in docs/previews/task*.png show projects, Today and history.

On Android, install over a disposable version 3 database. Verify offline relaunch, swipe, bulk selection, undo, keyboard, accessibility, picker cache cleanup and encrypted file previews. Test permission denial, date edits, completion, reboot and time zone changes with both finance and task notifications enabled.

## Day 5

Run tests/calendar.test.ts under TZ=America/New_York and the full suite under TZ=Asia/Kolkata. Cover overnight blocks, touching boundaries, month-end anchors, all-day spans, daylight-saving weekends, task and payment projections, stale writes, quiet hours, permission denial, rescheduling, action routing, duplicate prevention and snooze invalidation. The SQLite host tests use notification doubles. tests/cipher.py upgrades a v4 project with an existing task and completed subtask through v5 and checks the records after reopening.

The temporary React Native Web harness created a recurring meeting with location and reminder, checked the month and week, edited it in Day, searched Agenda and reopened saved alert preferences. docs/previews/cal*.png uses synthetic records. Native permission dialogs and scheduling are outside this harness.

On Android, use disposable data. Grant and revoke permission, inspect all three channels, time a reminder with the device offline, edit and delete its source, test snooze and dismiss, and verify lock-screen privacy. Try default taps, Mark complete and Mark paid with the app running, locked and cold. Verify no double posting. Check quiet-hour deferral, timezone changes, reboot, restrictive battery settings and recovery after reopening. Test restore reconciliation when restore ships.

## Day 6

Run npm test -- tests/knowledge.test.tsx. The suite uses host SQLite and React Native component tests with mocked native services. It covers upgrade and retained links, trash and restoration, tag normalization, stale writes, metadata and FTS results, task undo safety, private search, journal periods, Markdown, live checklist persistence and editor navigation. tests/cipher.py now verifies a linked v5 note and a new journal entry after encrypted reopen.

On Android, upgrade a disposable v5 database with linked notes. Type rapidly, change tabs, lock, terminate and relaunch after the saved indicator. Exercise low-storage failures. Check native keyboard, enlarged text, TalkBack, dark mode and narrow widths. Verify file selection, cancellation, cache cleanup, text and image previews and both exports. Reopen a trashed then restored note from Tasks and Projects. Verify biometric rejection and re-entry from the journal, quick add and app background. Confirm protected results and history remain absent on Today.

## Day 7

Run npm test -- tests/productivity.test.tsx with TZ=Asia/Kolkata and TZ=America/New_York. Check scheduled streaks, changed targets, queue cancellation, expiry, paused intervals, local midnight, daylight saving, analytics and sheet interactions. Native services are mocked. tests/cipher.py checks encrypted reopen through version 7.

Upgrade a disposable v6 Android database. Verify partial counts, undo, pause, resume, archive and historical targets. Try a reminder across quiet hours and a countdown with permission denied. Lock, background, terminate and relaunch during running and paused timers. Verify one completion, alert timing, deep links and history. Check dark theme, TalkBack, large type and small screens. Compare Insights with a timed session spanning midnight.

## Day 8

Run npm test -- tests/work.test.tsx in Asia/Kolkata and America/New_York. Verify existing links, rollback, unique postings, cents, refunds, overpayments, future dates, application history, scheduling, study progress, attachments and navigation. tests/cipher.py now upgrades an encrypted database through v8 and reopens the client and linked project.

On Android upgrade a disposable v7 database. Save a client and extend an existing project. Log a partial payment, attach an existing cost, change it in Finance and compare balances and profit. Try offline interview and payment alerts, rescheduling, cancellation and cold taps. Check a preparation task, study block and focus session. Verify PDF export, cache cleanup, picker cancellation, denied permissions and lock recovery. Check keyboard reachability, light and dark mode, TalkBack and large text.

## Day 9

Run npm test -- tests/integration.test.tsx and rerun with TZ=America/New_York. The suite uses host SQLite, the libsodium sumo JavaScript wrapper and mocked SecureStore. It covers new and existing profile restore, encrypted round trips, schema rejection, Unicode, attachment equality, FTS, PIN throttling, lock retention, invalid metadata, foreign keys, stale safety copies, simulated disk failure, CSV escaping, JSON omissions, widget order and quick contributions.

Device release gates include upgrading a disposable v8 store, checking libsodium native loading, exporting to a real document provider, importing after reinstall with a different device key, reopening with verified counts, testing a corrupt archive, low storage and process termination, and checking notifications after restore. Test immediate and delayed locks, wrong PIN throttling, biometric cancellation and enrollment changes. Verify lock and screen capture on modal windows, balance masking in account search, TalkBack, large fonts, both palettes, all accents, reduced motion, calendar start day and narrow displays. Measure restore time and peak memory up to the 8 MiB limit.

## Day 10 release qualification

Run the checks above, then run the full Jest suite under TZ=Asia/Kolkata and TZ=America/New_York. Run `DAYOS_BENCH=1 npm test -- tests/knowledge.test.tsx` to compare 15 host SQLite reads per query on 5,000 synthetic notes. The integration suite restores to a fresh file, closes it and verifies linked records and pending reminders after reopening. Only device tests can establish cold-start time and reminder delivery.

1. Run `bash -n scripts/release-android.sh` and `node tests/release.cjs`. After Android prebuild run `node tests/release.cjs --native`. Confirm the native libraries were extracted by react-native-libsodium during installation.
2. Use a provisioned Linux build host with Bash 4+, JDK 17, ANDROID_HOME, platform 37, Build Tools 37.0.0 (override via DAYOS_BUILD_TOOLS), Gradle dependencies and the required NDK. No license acceptance is scripted. Supply DAYOS_KEYSTORE outside the checkout and DAYOS_KEY_ALIAS. Inject DAYOS_STORE_PASS and DAYOS_KEY_PASS privately. Set DAYOS_CERT_SHA256 from an independently trusted release certificate fingerprint. Never commit keys, secrets or signing logs.
3. Run `npm run release:android` in a fresh checkout. It prebuilds, checks flags, assembles unsigned, aligns, signs and verifies the artifact. Require a successful exit, matching signer, package, version and a non-debuggable build. Record the printed size in bytes and SHA-256 of release-artifacts/DayOS-1.0.0.apk for this commit. Never distribute an old output after a failed run.
4. Use a disposable physical Android device. Record device model, OS, commit and APK hash. Install with `adb install release-artifacts/DayOS-1.0.0.apk`. Repeat separately with `adb install -r` over an older disposable build signed with the same key. Stop on signature mismatch. Never uninstall to bypass a mismatch on a device containing user data.
5. Start without Metro in airplane mode. Run tests/onboarding.yaml on a fresh launch, then capture a note and task, complete the task, post income and a transfer, verify totals and restart. Check scheduled alerts after reboot and denial, backup and restore, lock behavior and the Day 9 gates. Record five cold launches with `adb shell am start -W -S -n in.dayos.personal/.MainActivity` and time until Today is usable. Record failures and retest fixes before tagging.

## Production audit follow-up

1. Run both time zones, host storage and SQLCipher checks above. Confirm migration 9 → 10 and import of a schema 9 archive into a version 10 database. Confirm additional local profile fields are omitted. The archive limit remains 8 MiB.
2. Run python3 tests/alignment.py and node tests/release.cjs --native after prebuild. The release host also needs Python 3 and GNU readelf. Fixture parsing alone does not check the ABI of an actual APK.
3. Exercise all seven More groups. Save, replace and remove a photo. Try oversized and malformed input, lock interruptions, long names and invalid email. Verify restart defaults, disabled account fallback, profile isolation on restore and external backup recovery.
4. Change a funded target, reject a target below the allocation, reject moving contribution history, cancel deletion and then confirm deletion on disposable records. Compare ledger balances before and after. Test rapid taps.
5. Verify permission status, master mute, each category, generic body, test action, quiet hours, rescheduling, read toggling and history deletion. Inspect actual pending jobs and verify reboot and force-stop behavior. History alone cannot demonstrate delivery.
6. Complete the original cross-module device checklist. Record hardware, OS, font size, screen density, binary hash and measured cold start, memory, restore time and APK size. Test a 16 KB device, TalkBack, edge-to-edge, system back and dark splash. Replace browser evidence with release screenshots before store submission.

## December 18 productivity qualification

The SDK 58 development client requires regeneration. Use a clean checkout with Node 24.3+ on the 24.x line and npm ci. Compile with Android 37 and target 36. Validate the extracted react-native-libsodium libraries, SQLCipher, FTS and release signing guard in the generated build. Keep the old signed test build and a verified recovery archive for upgrade testing.

Automated React Native component cases exercise Agenda, the compact Insights view and quick task entry at 320, 360, 390 and 430 logical pixels with 1.4 font scale. The renderer has no Android text measurement, keyboard or system insets.

### Required on physical Android before release

- Install the signed APK and verify its certificate, clean launch offline, and upgrade over the previous signed build with disposable data. Check encrypted reopen, PIN, biometrics, app lock, backups, notes, task history and exact account balances.
- At each width above check normal, 140% and largest system text, both themes, TalkBack, bottom navigation, keyboard submission, calendar tap targets, overlapping text and child-page back navigation. Check the preferred launch tab and cold reminder links.
- Complete a late repeating task, undo, update its successor, try undo again, move multiple tasks and verify no lost checklist items. Check a linked note and a meeting follow-up after restart.
- Leave Focus running across midnight, pause, resume, kill and relaunch. Check countdown expiry while locked, reboot, daylight saving and timezone changes. Compare project and task totals against active segments. Confirm breaks and pauses are excluded.
- Revoke and restore notification permission. Reschedule, snooze and complete while offline. Check quiet hours, stale notification cancellation and delivery under battery restrictions. Confirm one failed job does not prevent later jobs.
- Profile thousands of tasks, many habits, attachments and a large restore on lower-memory hardware. Check frame time, startup, memory, data integrity after interruption, and storage exhaustion.

No signed APK installation or device acceptance was performed in this pass.

## Biometric lock · Android build 3

For a disposable standalone hardware test, run **DayOS biometric QA APK** from GitHub Actions or run `bash scripts/biometric-apk.sh` in a clean checkout on a provisioned Android 37 host with Build Tools 37.0.0 and JDK 17. It builds an isolated app named DayOS Biometric QA, with a one-use test certificate and package in.dayos.personal.biometricqa. Each run has a different signer. Use disposable test records only. It cannot update the production installation. Never uninstall the original app or clear its data to address a signing conflict.

For a real update, use the original release certificate and scripts/release-android.sh. Verify the previous signer, package, version code, backup and encrypted restore before attempting the upgrade. The generated manifest, Expo module resolution and ReactActivity inheritance checks are host evidence only.

Physical acceptance is pending. Record phone model, Android version, installed APK hash, enrollment type, exact inline status and whether a system sheet appears. Never collect PINs, sensor data or private records.

1. Start without biometrics enrolled. Check setup and Settings → Privacy. Verify enrollment guidance, the Android settings shortcut and a successful return without automatically enabling the lock.
2. Enroll a fingerprint. Tap Enable twice rapidly. Expect one prompt, immediate loading and no state change on cancellation. Try non-matching and matching scans. Confirm the saved state after restart.
3. Force-stop, reopen, cancel unlock and confirm the dashboard stays hidden. Unlock with a matching biometric and separately with the existing DayOS PIN. Test immediate background lock, timed resume, background during verification, Android Back and device lockout.
4. Cancel Disable, restart and confirm the lock is still enabled. Authenticate to disable. Confirm the PIN still protects the app after restart, and all records and backup access are intact. Verify protected journal and backup flows.
5. On a second device, check unavailable hardware, face unlock, enrollment removal, restored enrollment, interrupted prompts and previous signed build upgrade. Confirm no PIN bypass, automatic database recreation or sensitive logs.

## Android layout checks

The DayOS Android layouts workflow builds an isolated ARM64 and x86_64 QA APK. Its second job installs the APK on an ephemeral API 35 emulator. scripts/android-layout.ts operates only on that disposable emulator. The layout checks use the accessibility hierarchy with screen-capture protection enabled. They exercise setup, navigation, account appearance and spending calendar controls at 320, 360, 390 and 430 dp with larger text.

Also inspect real-device text wrapping, screen reader output, empty and crowded calendars, the tallest bars, swipe and arrow navigation, rotation, long account names, very large values, the balance eye and persisted colour selection. Check contrast in both themes, reduced motion and scrolling on budget hardware. Bounds and accessibility tests cannot establish pixel quality or frame rate.

## Write Assist release checks

Run `npm ci`, `npm run typecheck`, `npm run lint` and `npm test` from the app root. Run `npm ci && npm run typecheck && npm test` inside backend with Node 24. The two suites are intentionally separate. Isolated tests substitute the network boundary. They do not establish live Gemini quality or availability.

Before enabling a deployment, complete the live checks in [backend/README.md](../backend/README.md) and the following on the signed Android build.

1. Upgrade a disposable encrypted installation. Verify Write Assist starts off, missing or revoked sessions and non-owner Google accounts make no provider calls, signing out keeps offline editing available, and all existing screens, financial balances, reminders and backup recovery still work in airplane mode. Confirm no writing traffic on startup, navigation, typing, selection, preview cancellation before submission or ordinary saves.
2. At 320, 360, 390 and 430 dp, use large text, TalkBack, light and dark themes. Check sparkle labels, touch targets, dropdowns, selection handles, scrolling and the keyboard in every supported editor. Verify the unlocked journal only. Verify no text is accessible behind a lock.
3. Select the middle of a passage with private markers on both sides. Verify the request contains the reviewed source and four metadata fields only. Confirm a linked meeting identifier never goes to the provider. Test English, Tamil and mixed-script output. Inspect the exact changes after Replace and Insert, including emoji and the 280-character bio limit.
4. Cancel in flight, background, lock, disconnect and retry. Simulate timeouts, malformed output and quota exhaustion. Confirm no delayed result writes data. Confirm only explicit apply-and-save updates a note or journal. Verify changes stay local across restart and preferences do not enter backups.
5. Examine the signed artifact, logs and network destinations without using live user data. Verify no provider key, direct Gemini calls or request-body logs. Confirm the kill switch, cross-instance throttling and project cost controls. Approval of the publisher privacy notice is still required.

Native signing, device acceptance and the live provider checks are outstanding. The December 24 Android deadline takes priority over enabling this feature.

## Android update diagnosis before publishing again

1. Preserve the installed app and its data. From an authenticated EAS session inspect `eas build:view abe0c4fa-778c-49ca-8717-a08ccf3d9bf2` and `eas update:view 9e0c56b6-e67b-4937-8cae-92a954cf6b14`. Compare Android package in.dayos.personal, project, runtime 1.0.0, preview channel mapping and the individual Android update ID. The group ID is different. Inspect preview variable names and scopes privately. Leave shared account variables intact.
2. With USB debugging authorized use `adb shell pm path in.dayos.personal`, pull only the installed base APK and inspect its manifest and resources using Android Studio APK Analyzer. Verify update enablement, URL, resolved runtime, launch check and expo-channel-name request header. A local prebuild alone doesn't establish the channel embedded by EAS. Missing native update support or incompatible native modules cannot be repaired by JS.
3. Open online, wait for download, fully close and reopen. Check filtered Expo Updates logs for selection, rejection or emergency fallback without sharing tokens. A download alone does not establish a successful launch. General renders Write Assist even without a configured endpoint in b781f3b2. Missing UI alone cannot diagnose the cause.
4. On a candidate with More → App updates compare the running ID with the platform ID. Check offline retry, progress, deferred restart, confirmed restart, history across rollbacks, and cold launch in airplane mode. History starts with this feature and records up to eight transitions. Check large fonts and both themes at 320, 360, 390 and 430 dp.
5. Exercise Google return both warm and after process death, app lock, biometric and PIN fallback, sign-out, cancellation, expired and revoked sessions. Verify balances, reminders, offline editing and encrypted reopen. Never clear storage or uninstall the original app.

## Welcome sign-in acceptance

- On a fresh test installation verify the original setup and restore paths and the single new Continue with Google action in light and dark themes. Cancel Google and verify both original paths still work.
- With the allowed Google account, return warm and after Android process death. Verify the existing first profile step opens once, both fields are editable and an invalid email cannot advance. Change both, complete onboarding offline and reopen. Verify the local changes persist, AI stays off, and the signed-in identity remains independent.
- On an existing locked installation, connect from More → General with suggestions disabled. Verify no setup, profile change or bypass of PIN or biometric protection. Test logout, revoked sessions, expired sessions, airplane mode and reconnect. Check that no credentials appear in portable backups or diagnostic logs.

## Daily workflows and shared Android permission

Use a signed Android build and a separate test installation for first-run permission tests. Preserve the original installation and its records.

1. Grant notifications during setup. Add a scheduled task, an event with multiple offsets, a counted habit, a focus completion alert, a goal and a budget alert. Expect no further Android requests or event permission buttons. A reminder time belongs to its record. Granting permission should never schedule an alert for every record.
2. Deny the initial request on a fresh test device. Check that local planning works. Grant access from Android settings and resume DayOS. Confirm the permission label updates, then revoke externally and check it again. Respect quiet hours, global pause and individually muted categories through every change. Check delivery and tapping each notification on hardware.
3. Choose another date in Calendar, return to Agenda and create an event, task and weekly habit. Confirm the date on every form, including when the day already has items. Open all tasks for that date. Tap a task title for details, its edit action for the editor, then its checkbox to complete and reopen. Check recurring history and that no unrelated date is modified.
4. Tap a habit name to see history. Log, undo and finish a counted habit. Confirm target edits preserve the logged target. Future check-ins must be unavailable.
5. With multiple goals, open the featured one and verify the account and target. Try a suggested amount without submitting, then contribute and withdraw. Verify allocations, available funds, hidden amounts, unchanged ledger balance and protection against rapid repeated submission.
6. Repeat the navigation at 320, 360, 390 and 430 dp with large fonts, in both themes and airplane mode. Compare against stored records after restart.

## Workspace data maintenance

Use a **disposable** installation or a verified external encrypted backup, not personal records.

1. Open More → General → Sample data on an empty workspace. Cancel the confirmation and verify nothing changes. Confirm Add sample data; inspect Today, Finance (calendar/chart, transfers, budgets, goals and bill/debt plans), Planner (inbox, overdue, upcoming, completed, recurrence), Notes/journal, Habits/Focus and Workspace (client, freelance, application and learning). Records must persist after restart and airplane mode.
2. Edit a sample record, complete a task, contribute to a savings goal, add a reminder and make a backup using the existing workflows. No duplicate sample load, automatic payment, AI call or automatic per-record reminder should occur.
3. More → Storage → Clear data: cancel, enter an incorrect confirmation, and verify that records remain intact. Back up first if needed. If the journal is protected, cancel biometric verification and ensure the operation stops.
4. Type CLEAR, confirm the destructive action, unlock again if configured and verify empty records, search, attachments, history, jobs and active timer. Confirm native pending and delivered reminders no longer reference removed records. Existing daily reminder preferences may schedule new generic summaries.
5. Confirm profile/avatar, appearance, notification permission/preferences, Google session, PIN, journal lock and backup history remain unchanged; restore a verified archive and confirm records reappear. Reload sample data after clearing and test a second clear.
6. Repeat with light/dark mode and large fonts. Clearing is logical deletion inside SQLCipher, not a secure device wipe or removal of external backups.

### December 19 · Today and reminder acceptance on signed Android

Use a dedicated test device and disposable records. Leave the owner's installation and backups untouched. Record version, running update, device, Android version, local time and results.

1. Start offline without selecting Planner. Quick-add a task with only a title. Verify it appears immediately on Today, opens by title and persists after process restart. Repeat with Inbox and Tomorrow. Check Weekly review and tomorrow's Agenda without counting either task as due today.
2. Add a timed event, all-day event, active daily habit and additional goal. Check their names on Today, including after six items with Show more. Hide a widget, save another record and confirm the widget stays hidden until restored using Customize Today. Repeat at 320, 360, 390 and 430 dp with 140% font scale.
3. Grant notifications once. After 09:00 add a reminder and check the proposed future time. Reject a past time and an elapsed one-off event lead. Verify delivery with the screen locked, snooze, open the correct record, then reschedule and confirm no stale or duplicate alert. Repeat with permission denied and after reboot.
4. In Weekly review move overdue and undated tasks to today, tomorrow and a chosen date. Check counts, project, checklist, recurrence and alert times. Near midnight verify that a failed batch leaves all records untouched. Cross midnight and inspect both Today and Planner.
5. Only on a separate empty test workspace, load sample data, then add a manual item. Verify both appear. Do not use Clear data to remove individual samples.

### December 19 · App lock acceptance (physical Android pending)

1. Start with an existing PIN and one-minute auto-lock. Verify the upgrade leaves both unchanged. Background for 45 seconds and then 65 seconds. Repeat with immediate, five-minute and fifteen-minute delays. Confirm elapsed time is counted only while away.
2. Under More → Security & privacy select Only on launch. Cancel verification, then confirm the previous delay still applies. Verify with a valid PIN or biometrics. Return after several minutes with the process alive and check that the same page remains visible. Force-stop and reopen to verify the cold-start gate.
3. Test PIN only, biometric only, both and neither. Cancel Android authentication and check that access stays blocked. Switch between methods, background the PIN screen and verify typed digits are cleared. Confirm incorrect PIN throttling, successful retry and that removing one method leaves the other active.
4. Check the centered DayOS unlock card in light and dark mode with keyboard up, large text and TalkBack at 320–430 dp. The system biometric prompt follows Android's own layout. Verify existing encrypted records and the independent journal lock remain intact.

### December 19 · Mobile screen review

- On a signed Android installation try light and dark themes at 320, 360, 390 and 430 dp and large text. Check long Tamil and English note titles, tags, checklist toggles, pinning, archive restore, and empty searches. Use each Workspace tab and open linked tasks, events and notes.
- Check Search category filters, recent queries, clear history, protected journal exclusion and hidden transaction amounts. Open a search result and return without losing the query.
- Compare Upcoming and History across local midnight in both clock formats. Verify readable names, unread filtering, read and delete actions, pagination and notification deep links. Confirm system notifications retain the existing privacy preferences.
- On a test profile pick camera JPEG, PNG, WebP, GIF, HEIC and AVIF where the OS supports them. Try a 10 MiB original and another one byte over, corrupt data, cancellation, lock interruptions and low memory. Confirm inline feedback, removal and replacement. Reopen offline, check Today and More, then verify that a different restored profile cannot see the previous photo. No automatic conversion or animated playback is guaranteed.

## Productivity upgrade · physical Android checks pending

- Move a weekly 09:00 task to today after 09:00. Confirm one catch-up alert survives a restart, then complete it and check the next occurrence at 09:00. Test cancellation and a muted task category.
- With quiet hours 22:00–07:00, set an event for 22:30 with both 10-minute and at-start alerts. Expect one notification at 07:00. A different event at that time must still alert separately. Check dismissal and snooze.
- Open Planner → Agenda before and during overlapping events. Check suggestions with short, long and unestimated tasks. Verify the offered task opens its details and no deadline changes automatically.
- From Today → Tasks → Wrap up today, move only selected items to tomorrow, reopen offline and verify Today, Agenda and Weekly review agree. Check at 320–430 dp, larger fonts and both themes.
- Pause and resume linked focus, then end over estimate. Check task detail and the same-weekday comparison across midnight and both week-start settings.
