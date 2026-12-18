# Runtime boundaries

Expo Router mounts a root security and setup gate before rendering five tab routes. The root loads fonts and a single connection. Setup uses React Hook Form for draft fields and Zod at commit. Device prompts live in src/core/device.ts. The native build embeds the SQLite extension and local fonts. No server, account or seed step is required.

src/core/database.ts coordinates SecureStore, migrations and Drizzle queries. Profile and account writes commit together. The React session holds a replaceable query snapshot, refreshed after writes. Zustand holds transient navigation state. More updates the owner after a successful write. Today filters entries by device-local day and renders selected sections in saved order.

src/features owns screens and capture. src/shared/ui.tsx owns tokens, artwork and controls. PageStack hosts full-screen workflows above the Expo Router tabs. Each mounted parent reads its own navigation parameters from PageContext, preserving the selected record, scroll position and draft while hidden. Quick add and menu choices replace their launcher. Task, event and entry options reuse the current draft. Header and Android Back return one step. A security reset clears the entire stack. Navigation history stays in memory. PageLayer filters only the preceding page on Android API 31+ and supported browsers. Covered layers ignore pointer input and leave the accessibility tree. Web layers also use inert. No snapshots or additional native dependencies are required. The session loads wallet balances without fetching the notebook. Split domain-specific tables and use cases as each module grows. Keep migration 1 readable for upgrades.

Future sync should consume versioned changes behind an opt-in adapter. No transport is installed. Device backup and recovery must precede sync.

## Personal finance

src/core/ledger.ts holds amount validation, reporting, posting, filtering and account operations. The repository uses the same Expo SQLite connection as Drizzle, with bound native SQL for the ledger view, date queries and aggregates. The balance snapshot is rebuilt from postings after writes. No separate balance is persisted. The selected page and edit target are transient in Zustand.

app/finance.tsx delegates to src/features/finance/Finance.tsx. Overview, History and Budgets share a month selector. Manage groups account and category operations. PageStack mounts TransactionForm for financial entries. Today renders active balances. The default history query reads 21 rows and shows 20, expanding on request. Overview reads four recent entries. The search term is literal and bound. Text matching uses SQLite lower(), which has limited case folding outside ASCII.

## Financial planning

src/core/planning.ts owns savings, repayment validation, subscriptions, recurrence and costs. A calendar anchor preserves the original billing day after a short month. Date arithmetic operates on UTC representations of date-only values. Notifications use local 09:00. Amounts remain integer minor units. Contributions check the linked account balance less all current allocations. A later expense can reduce available cash below existing allocations. The savings view then warns the user.

src/core/insights.ts computes daily spending after refunds, elapsed-day averages, net cash as a percentage of income, period comparisons, budget windows and alert eligibility. Rollover is explicit. It snapshots the current monthly limit plus unused funds and refuses to overwrite an existing next-month budget. Subscription annual estimates use 52 weekly, 12 monthly, 4 quarterly or 1 yearly payment, excluding one-time items. Monthly estimates round the annual equivalent to the nearest minor unit.

src/core/financeReminders.ts serializes reconciliation, compares identifiers against the native queue and only cancels DayOS finance jobs. The unlocked Home lifecycle in app/_layout.tsx triggers reconciliation on initial load, app activation, day changes and refreshed snapshots. Due auto-record entries are processed in batches of up to 100 and the snapshot is reloaded after a batch. The app does not initiate payments or run a permanent background service.

src/features/finance/Plans.tsx provides the three planning sections and reusable trend and due-date components. Upcoming payments appear in Today when its Finance section is enabled. History treats linked postings as read-only. Regular transactions retain their existing edit workflow.

## Tasks and projects

src/core/tasks.ts owns validation, SQL queries, checklist updates, project counts and transactional mutations. Completion generates one successor using the original calendar anchor, resets checklist state and preserves note links. Files remain on the original task. Undo and bulk operations run atomically. src/core/taskReminders.ts reconciles future local reminders using a separate dayos-task- identifier prefix. Planner and Today share task controls. PageStack opens editors by ID and refreshes session state after writes.

## Calendar and notification routing

src/core/calendar.ts validates device-local wall times and expands series over the requested range. Timed conflicts use half-open intervals. Projected obligations and task deadlines come from the existing tables. Calendar navigation stays within Planner. Today shows events when Planner is enabled. PageStack reuses its event editor for project links and notification opens.

src/core/notices.ts handles channels, categories, preferences, quiet hours and scoped reconciliation for calendar, task, finance and budget jobs. Persistent IDs let the app retain matching OS requests, cancel obsolete requests and replace missing requests. Pending writes precede scheduling. Scheduled means the API accepted the request. Elapsed means the target time passed. Received records an observed callback. No delivery inference is made from elapsed time.

Home installs response listeners only after setup and unlock. src/core/responses.ts resolves the OS identifier against SQLite. Task completion and financial posting require review. The existing payment form checks the outstanding occurrence again at commit. On cold start, unlock, app resume, day or time-zone offset change, clock jumps and snapshot changes, Home refreshes scheduling. Expo's bundled Android receiver handles supported reboot broadcasts. The installed Expo alarm delegate checks exact-alarm capability and falls back to inexact scheduling. DayOS does not request extra exact-alarm access. Future restore must reopen the verified database and reconcile before normal use.

## Notes and knowledge

app/notes.tsx delegates to src/features/notes/Workspace.tsx. PageStack hosts the note and journal editors and the Today search shortcut. src/core/notes.ts handles persistence, links and review queries. Valid edits commit synchronously before dismissal. The editor keeps the latest revision in a ref so rapid changes use the previous successful write. A conflicting revision stops the write and leaves the local draft available for retry or explicit discard. Body updates use the existing FTS triggers. Metadata-only edits avoid rewriting the body. Adding a link to a generated task clears its pristine flag to prevent undo deleting later user work.

The notes repository queries short labels by profile and day for Today and by link owner for task and project details. Trashed notes never appear. Archives remain available for linking. The editor picker can still request all labels. The notebook queries previews in pages of 30. The editor fetches the full text by UUID. src/core/markdown.ts provides the line and inline rules for preview, checkbox toggling and text export. src/core/search.ts uses bound queries over current records and the existing FTS5 index for note and task prefixes. New modules must supply scoped queries and record navigation before joining search.

## Productivity

src/core/habits.ts resolves dated rules and saved counts for Today, Calendar, history and reminders. Streaks advance on completed scheduled dates. An unfinished current day remains open. Manual calendar events remain independent.

src/core/focus.ts commits timer transitions and intervals together. The UI clock repaints from timestamps without writing every second. The app shell checks expiry on entry, wake and the foreground deadline. Recovery closes at the intended deadline. Weekly insights split active intervals at local midnight and exclude breaks and paused time. The routine queue shares the Calendar channel and respects quiet hours. Search and notification responses open the matching record in the page stack.

## Professional workspace

src/features/Workspace.tsx uses the shared page stack. src/core/work.ts owns client validation, project extensions, status history, resource links, file persistence and financial summaries. saveProject accepts an optional callback inside its transaction. Links are updated by difference. A stale workspace draft cannot overwrite changed project links. saveTransaction accepts a freelance project ID for a new posting and rolls back both writes if linking fails.

Realized profit equals received income less expenses net of refunds. Estimated profit equals the full quote less those same costs to date. It assumes no further costs. Entries after the device-local reporting date, transfers and adjustments do not count. Excess payments are shown separately from outstanding balances.

Applications use Work projects and learning goals use Education projects. Appointment presets populate the standard Calendar editor. Interview dates come from linked events, so editing an event updates the workspace. Task progress excludes cancelled work. Learning time counts finished Study intervals excluding breaks. Search resolves records by UUID.

## Release integration

Home applies persisted appearance inside the setup and lock gate. src/core/appearance.ts validates settings and maps the legacy module list to widgets. Quick add reuses the event editor for reminders and the existing contribution transaction for savings. src/features/Personalize.tsx provides dashboard controls and extra widgets. Calendar and habit display order can start on Sunday while the stored weekday mask stays Monday-based.

src/core/access.ts owns device lock policy and PIN verification. src/core/vault.ts wraps libsodium. portable.ts owns snapshots, staging, transactional replacement and export formatting. files.ts handles picker boundaries and verified copies. DataTools.tsx exposes these operations to setup and More. A successful replacement remounts the session to discard old editors and rerun reminder reconciliation. See BACKUP_FORMAT.md.

## Installation preferences and recovery

Version 10 adds installation-local preferences and avatars keyed by profile UUID plus disposable read markers for notification history. src/core/local.ts validates preferences, separates image loading from routine reads and keeps summary queries in SQLite. More opens categorized panels through the existing capture modal. Android settings owns cache and storage clearing. Support information is selectable and shared only through a user action. src/shared/Brand.tsx reads app.json. The release script also pins the expected package and version independently.

Private reminder content changes trigger reconciliation for matching scoped timers. Marking a history row read or removing it does not dismiss the job. Muting a category reconciles its managed queue without removing the underlying record.

## Productivity on Expo SDK 58

Task completion retains the original due date and actual completion timestamp. A late series advances once to its next scheduled date strictly after the later of its due date and local completion day. Missed slots produce no synthetic history. Manual moves update both date columns atomically and re-anchor recurrence. An existing start after the new due date moves back to the due date. Completion at the calendar ceiling ends the series. Edited successors cannot be erased by undo.

Quick entry defaults to Inbox. Details carries the unsaved title and chosen date through PageContext. Notes create task_notes links on save. Event follow-ups copy the saved project and store a trailing dayos-event reference in the editable task description. Removing that line detaches the link. A missing source event leaves the task intact. Database version 10 and portable archive schema 9 are unchanged.

A focus session snapshots the open task's project at start, falling back to an explicitly selected project for an unassigned task. Task and project totals combine finished elapsed time with the one active session. Daily and weekly metrics use local-midnight intersections with persisted segments and the current running interval. Breaks are excluded. Native scheduling failures leave affected jobs pending while remaining jobs are attempted. Reconciliation retries on refresh or foreground.

## Local visual summaries

The Finance calendar reads one bounded, grouped SQLite query for the selected and preceding months. The date keys are local calendar dates. Keep SQL sums as decimal text until converted to integer minor units. Compare net spending after refunds against the previous month through the same day for an open month, or the whole preceding month for a closed month. Omit the percent when the prior net is nonpositive. Day intensity represents gross purchases. A refund does not erase a purchase day. Days without recorded purchases and consecutive days at the selected period end exclude future dates. Hide the statistics when the elapsed period has no expense or refund records.

Account card palette indices are optional device preferences keyed by account ID. No table or backup version changed. Focus, habit and task cards consume the existing weekly insights snapshot. Charts require no network access, image capture or embedded browser.

## Optional writing path

The existing installation-local preferences JSON defaults Write Assist off. No migration or portable schema change is required. WritingField reuses Field and the existing theme. Supported editors provide a field category and the normal edit callback. The inline panel captures a selection, lets the user review or type the source, and calls suggest only through explicit submission. Previews and correspondence drafts stay in component memory. The parent callback runs only on acceptance. A task's trailing meeting reference stays outside the request and replacement range. The journal gate runs before its fields mount.

The mobile transport sends a five-field request over HTTPS with no record IDs, files, contact list or database access. The optional Welcome login prefills editable name and email once. Setup commits the profile, optional local email and initial account together inside the existing encrypted transaction. Settings sign-in bypasses setup. Neither flow enables generation automatically. Google owner verification issues a device session via a one-time proof exchange. Opaque credentials live in SecureStore. The backend checks Redis for revocation and shared quota. Session credentials never enter SQLite or Gemini. The Vercel function validates the input again, applies limits and calls Gemini Flash. No cloud startup, background sync, queue or automatic retry exists. See backend/README.md for operational controls.

## Daily planning and notification access

Agenda and Calendar share the selected date in Planner. Dated pages pass initialDay through the existing page stack. The day being inspected and the actual local completion date are independent. Task details and habit history are read-only on entry. Daily habit projections use an indexed lookup of the applicable rule and the selected day's log. A stored log target overrides a later schedule change. Historical timelines still drive streaks and date ranges.

Android owns one notification grant. src/core/device.ts checks it before any explicit request and shares a pending request across callers. src/shared/useNotificationAccess.ts observes grants and checks again on resume. No permission flag is persisted in SQLite. Delivery still checks the global pause, category mutes, schedule, and quiet hours. Neither enabling a record reminder nor returning from Android settings resets saved notification preferences.
