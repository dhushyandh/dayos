# Database version 10

dayos.db uses SQLCipher, WAL and foreign keys. src/core/migrations.ts defines the authoritative DDL. src/core/schema.ts maps rows for Drizzle. Each array entry increments user_version. Pending DDL and integrity checks run in one transaction. Unknown future versions fail closed. Append migrations and upgrade tests together.

All primary IDs are UUID text. created and updated are Unix milliseconds. A unique constant index limits profile to one row. Currency codes in this build all have two decimal places.

| Relation | Data | Constraints |
| --- | --- | --- |
| profile | Display name, currency, theme, ordered modules JSON, lock | Nonempty name, lock 0 or 1 |
| accounts | Owner, name, kind, opening minor units, currency | Owner FK, integer opening within 14 digits, index on owner and creation |
| entries | Owner, task or note, body, local YYYY-MM-DD, done | Owner FK, nonempty body, date index |
| entry_search | FTS5 external content over entries.body | Rowid mirrored by insert, update and delete triggers |

## Migration 2 · Finance

Migration 1 stays unchanged. Existing accounts gain an archived flag defaulting to false. Their identifiers, ownership, currency and opening values remain intact. The single-profile constraint still applies. New tables have UUID keys with created and updated timestamps.

| Relation | Meaning | Constraints and access |
| --- | --- | --- |
| categories | User-defined names shared by transactions and budgets | Unique case-insensitive names using SQLite NOCASE. Foreign keys prevent removal while referenced. |
| ledger | One entry per financial operation | Integer minor units. Nonzero amounts, negatives only for corrections. Source and destination reference accounts. The destination must be distinct and present only for a transfer. Date, account, destination and category indexes support history. |
| postings | Read-only view of account movements | Expenses and outgoing transfers decrease their source. A transfer also credits its destination. Income, refunds and signed adjustments apply directly. |
| budgets | Monthly limit for all spending or a single category | A unique expression index permits one row per month and scope, including the null overall category. |

The repository validates local dates, 24-hour time, currency and account availability. An edit or delete changes both transfer legs because both derive from one ledger row. Current balance equals opening plus postings. Archived accounts leave the active total while historical cash flows remain. Totals use SQL integer sums returned as text and BigInt accumulation. There is no foreign exchange. All accounts created by the app inherit the profile currency.

## Migration 3 · Financial planning

The first two migrations remain in order and unchanged. Existing budgets keep their IDs, amounts and categories. New nullable starts and ends distinguish explicit inclusive windows from calendar months. A replacement unique index includes the period bounds. The alerts bitmask defaults to zero.

| Relation | Integrity and ownership |
| --- | --- |
| goals | Account FK, integer target, target date, priority, notes, icon, colour, start date and reminder preference |
| contributions | Signed allocation history linked to goals. The sum determines progress. These rows never enter postings. |
| obligations | Account and optional category FKs, kind, amount, cycle, original anchor, next due date, state, automatic mode and reminder preference |
| payments | Each row links one obligation to one ledger row. Both the ledger ID and the obligation plus occurrence pair are unique. A trigger blocks direct edits to linked entries. |
| budget_notices | A compound key claims each threshold once per budget. Removing its budget cascades to these claims. |

Payment creation, ledger posting and due-date advancement share a synchronous SQLite transaction. A recurring occurrence uses the due date. Partial principal payments also include the prior amount repaid. Only the most recent payment can be reversed, in a transaction that removes its link and posting and restores the prior due date. Automatic plans pause on undo. Cancelling a plan retains history.

## Version 4

Every Task entry gets a task_details row keyed by the original UUID. Migration copies day into due and uses updated as the best available completion time for old completed rows. A trigger supplies defaults on insertion. entries.done remains authoritative and the prior open status survives completion. A unique predecessor prevents a second generated occurrence for the same task. The pristine flag guards undo.

subtasks, task_labels, task_notes and task_files reference task_details. Projects own metadata and link through task_details.project, project_notes and project_ledger. Each ledger entry may link to at most one project. Project progress is derived from non-cancelled tasks. Existing entries, FTS indexes and financial rows stay in place.

## Version 5

Migration 5 adds tables and indexes without modifying previous rows. events stores local start and end dates, optional wall times, category, colour, optional project reference, description, location, recurrence rule and JSON lead-time selections. Blank times indicate an inclusive all-day span. The original start anchors monthly and yearly recurrence. An updated timestamp guards against stale edits and deletes.

reminder_settings is a singleton. Empty times disable the corresponding preference. notification_jobs stores an OS identifier, scope, kind, source ID, local occurrence date, revision, nominal and effective timestamps, state and snooze marker. notification_history refers to jobs and records observed transitions. Source IDs are polymorphic and retained for history when an event is deleted. The reminder resolver checks current source rows before acting.

## Version 6

An insert trigger gives each new Note entry one note_details row. The initial backfill uses existing UUIDs. The notebook view joins metadata with entry timestamps, day and body. A title-only note uses a nonempty fallback in entries to satisfy the original constraint. The empty_body flag keeps that fallback out of the editable body. Tags are normalized and stored comma-separated. Folder names are flat. note_files references note_details with cascading deletion. Archive and trash only update metadata and timestamps. Restoring clears the trash timestamp and preserves the previous archive state.

journal_entries has a unique local day, mood, four text fields and revision timestamps. journal_settings stores a singleton access preference. Journal text is separate from entries and entry_search. recent_searches stores up to eight distinct terms. Enabling journal lock clears this history and suppresses new history writes.

## Version 7

habits holds the current definition. habit_rules is keyed by habit and effective local day. A zero mask skips paused or archived intervals. habit_logs stores a positive amount and its original target per day. productivity_settings holds the display preference, timer minutes and alert preference. The migration creates no example sessions or habits.

focus_sessions stores duration and elapsed milliseconds, start, running interval start and end timestamps, activity, mode, round and optional task and project references. Deleting a linked record sets its reference to NULL. A partial unique index permits at most one unfinished session, including a paused session. focus_segments stores closed active intervals. An open interval lives on the session until pause, stop or expiry.

## Version 8

The migration adds clients, freelance_projects, applications, learning_goals, learning_resources, work_files and work_history. Each workspace extension uses a Planner project ID as its primary key. Clients may have several projects. Existing projects are unchanged until explicitly extended. Quotes are integer minor units. The unique project_ledger.entry constraint keeps a posting on at most one project. Project notes, tasks, scheduled events and focus sessions retain their existing foreign keys.

Project updates append activity inside the same transaction. Triggers track links, unlinks, ledger edits and scheduled event changes. Activity is a user-facing timeline. Authoritative amounts are always read from the ledger.

## Version 9

appearance stores accent, density, motion, account balance visibility, first calendar day, clock format, dashboard order and backup interval. NULL widgets derives the previous module order. An explicit empty list hides the widgets. device_policy contains a random SecureStore reference, timeout, failure count and retry time. backup_history holds local archive identifiers, timestamps, purpose and size. Both device tables are excluded from portable snapshots. No existing records are rewritten by migration 9.

## Migration 10

The local_preferences and local_avatar tables use a profile UUID as their key. These records intentionally survive portable table replacement. They are visible only when their owner is active. Switching owners through restore does not transfer or erase previous metadata. Clearing the installation removes all such records. history_reads references notification_history with cascade deletion. The new date index supports activity history. No migration modifies the original profile layout, app ID or database filename.
