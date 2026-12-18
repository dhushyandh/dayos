# DayOS · Android foundation

Version 1.0.0 candidate on feat/productivity-release with Expo SDK 58 and React Native 0.88.2. Source only. Use disposable data until Android qualification passes. See [release checks](docs/TESTING.md#day-10-release-qualification) before building or installing.

## Start on Android

Use Node 22.14+ (22.x) or 24.3+ (24.x), JDK 17, Android Studio and a configured Android SDK with API 37 and Build Tools 37.0.0, platform tools and a connected test device. Open a terminal in the directory containing package.json.

```sh
npm ci
npx expo install --check
npx expo prebuild --platform android --no-install
npm run android
```

The last command builds and installs the development client and starts Metro. Use npm start for later sessions. Expo Go lacks the custom SQLCipher build. The development client needs Metro for JS loading. Verify standalone offline startup separately with a bundled internal APK.

The manual GitHub Actions workflow also attempts a debug APK on a provisioned runner. It has not been run in CI. No keys, Android SDK, generated native projects or node_modules are included. The ZIP contains a local Git bundle. To resume with history from the extracted directory, run the following command.

```sh
git clone -b feat/dayos-brand DayOS.bundle ../dayos-work
```

## First run

Choose a display name, currency, theme and Today sections. Permissions and an initial account are optional. Tap + for a task, event, project, note, account or transaction. Tap a task circle to change completion. More manages preferences. Finance shows current balances and a monthly cash flow summary. Open Manage for accounts and categories. Tap a manual entry in History to edit, duplicate or delete it. Use Budgets to set monthly, weekly or custom limits. Date and payment method are under Change in the entry sheet.

See docs/PROGRESS.md for the handoff, docs/TESTING.md for verification and docs/previews for web-rendered setup screenshots. The attached specification is preserved in docs/PRODUCT_REQUIREMENTS.md. Its acceptance criteria describe the intended release.

## Financial planning

Open Finance → Plans. Savings earmarks existing cash in a linked account. Contributions and withdrawals change only the allocation. Bills records subscriptions, renewals, one-time bills and recurring expenses. Manual entry is the default. Auto-record writes due expenses on launch or resume, including past due dates. It never contacts a bank or pays anyone. Under Details, use Undo last payment to reverse a linked entry.

Debts tracks outstanding principal. Enter amounts already borrowed or lent and account for the original cash movement separately if necessary. Principal repayments change the selected account without inflating income or spending. Use a separate expense for interest.

Budgets provides opt-in 50%, 80% and 100% alerts, prior-period comparisons and manual monthly rollover. Finance → Overview shows daily spending and upcoming obligations. Verify reminders on a physical test device before relying on them.

## Tasks and projects

In Planner, use + Task for quick capture. Expand Project, checklist & more to add steps, labels, notes, dates or recurrence. Open a saved task to attach a small file. Tap a checkbox or swipe left to change completion. Hold a task for bulk actions. Use Projects to create a project, link transactions or notes and review progress.

Completing a recurring task creates its next occurrence. Undo can remove an untouched follow-up. If the next occurrence has changed, DayOS protects it and blocks undo. Rebuild the development client for the new document picker. Sample Planner renders in docs/previews/task*.png use synthetic data.

## Calendar and alerts

Open Planner → Calendar. Switch between Day, Week, Month and Agenda. Tap a marked day or use Find to search the period or jump to a date. Use + Event for meetings, appointments, interviews, time blocks and recurring reminders. For an overnight time block, set the end date to the next day. All-day end dates are inclusive. Editing or deleting a recurring event affects the whole series.

Open Planner → Alerts to allow notifications, review the upcoming queue and history, and set daily planning, evening review, overdue digests, default event reminders and quiet hours. Times follow the device clock. Android may delay alerts. Mark paid opens the matching record for confirmation and records a local transaction only. Reopen DayOS regularly to replenish scheduled reminders.

## Notes, journal and search

Open Notes → + Note or choose Note from quick add. Enter a title or body to start autosave. Format inserts Markdown. Preview renders it and lets you check off items. Details holds pins, favourites, folders, comma-separated tags, attachments, links, export, archive and trash. A folder appears when you type its name on a note. Use Filter & sort → Trash to restore an entry to its previous shelf.

Open Notes → Journal to write for today or tap a calendar date. Review a week or month, filter by mood and search within the period. Enable the journal lock to require biometric verification and exclude journal entries from global results.

Open Search on Today or Notes. Select a category, then tap a result to open that record. Protected journal searches stay inside Journal. Markdown and text exports are readable files outside the app. Use a private destination and disposable test records until recovery is verified.

## Habits and focus

In More, open Habits to set a start date, repeat days and a daily target. Tap to count progress, undo a log or review the monthly history. Pause a routine to skip scheduled days. Use Focus for Study or Work and optionally pick a task or project. Start each suggested break manually. Open Insights for this week's totals. Quick add also offers Habit and Focus. Notification permission is optional.

## Professional workspace

Open More → Professional workspace or Quick add → Workspace. Add a client, then create a freelance project. To reuse an existing Freelance or Education project, select it from the corresponding list and save the extra details. To record an advance or partial payment, enter the amount received and describe it in Finance. If the entry is already in Finance, choose Edit freelance project and link it there.

Applications use the shared Planner for preparation tasks, interviews and follow-ups. Learning goals support tasks, study blocks, saved resources and Study sessions. Set dates and alert offsets in Calendar. To open application and resource links, use a web connection.

## Day 9 integration

Rebuild the Android development client with react-native-libsodium 1.7.0. Its postinstall extracts the native libraries. Confirm the installed module contains libsodium/build before compiling. Expo Go cannot run this build.

- More → Appearance & dashboard changes theme, accent, density, motion, balance masking, calendar week start, time display, streaks and Today widgets.
- More → PIN & auto-lock sets the fallback PIN and background timeout. Configure biometrics separately. Keep a recovery passphrase and an exported backup outside the device.
- More → Backups & exports creates a local encrypted copy. Use Export on the history row and confirm that the exported file is readable. Select a copy or choose a file, validate it and confirm replacement. On a new install, choose Restore encrypted backup from the welcome screen.
- CSV and JSON are unencrypted exports. JSON excludes journal entries, recent searches and attachment files. Neither is a restore format. Keep test data disposable while native acceptance is pending.

See docs/BACKUP_FORMAT.md and docs/TESTING.md for scope and limitations.

## Production audit

See docs/PRODUCTION_AUDIT.md and docs/store for source coverage, draft copy and browser evidence. Database revision 10 preserves archive schema 9. No signed release or physical acceptance. Refresh the direct package notice index with node scripts/licenses.cjs after dependency changes.

## Optional Write Assist

Open More → General → Write Assist to enable suggestions, choose an output language and set a tone. Choose Continue with Google here even when suggestions are disabled. On a new installation, the same button on Welcome prefills an editable name and email before the usual setup steps. Connecting from Settings leaves the local profile unchanged. Editing profile fields cannot change the authorized Google identity. Device sessions stay in SecureStore outside portable backups. More → App updates shows the running version and update history. Google sign-in and generation require a configured build or compatible OTA and internet access. Session expiry never blocks local tools. [Backend setup and release controls](backend/README.md) cover deployment and secrets.

Select a passage and tap the sparkle, or enter keywords in the separate request field. Review the text, writing task, field type, language and tone before sending. Nothing is sent by opening a field. Select whole field explicitly to transform a complete draft. Replace edits the selected span. Insert adds after the selection or at the cursor. Regenerate sends another request. Cancel discards the preview. Notes and journal require an explicit apply-and-save action. Other forms retain their existing Save step.

Profile bio, notes, unlocked journal prompts, tasks, project descriptions and workspace editors support writing help. Client messages, introductions and emails also have temporary draft fields in their respective editors. Copy text before leaving. DayOS does not send email or contact clients.
