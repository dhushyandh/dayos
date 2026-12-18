# 1.0.0 candidate · Android · Unreleased

Choose one of six DayOS logos for Today and About under Appearance & dashboard. The launcher and splash use the Daybreak symbol.

This build adds a local profile with photo and activity totals, categorized preferences, startup and capture defaults, editable savings targets, confirmed goal deletion, notification history controls, generic alerts and new launcher and splash artwork. Database revision 10 reads portable schema 9 backups. Additional local profile details stay on the device.

DayOS brings Today, finance, planning, habits, focus sessions, notes, journaling and project tracking together offline. Customize the home screen and appearance, lock the app and export a passphrase-protected backup.

Today now loads only active notes for the selected local date and profile. Existing archived links remain accessible from tasks and projects. Alerts remains available at the top of Today. The earlier candidate used database revision 9.

Use disposable test records pending physical acceptance. Backups support schema 9 with an 8 MiB plaintext limit. Keep the backup passphrase safe. There is no reset. Native restore, reminders and production signing remain unverified. See KNOWN_ISSUES.md.

# 0.1.0 · Development source

Initial Android project with five tabs, guided setup, four offline illustrations, light and dark palettes, account opening amounts and local task and note capture. Migration 1 creates the encrypted database structure and a full-text index. No server or production data is included.

This is a source handoff. Device qualification, recovery and production signing remain outstanding. See KNOWN_ISSUES.md before testing.

## Day 2 development update

Adds manual income, expenses, transfers, refunds and adjustments, monthly budgets, history filters and account management. The second migration preserves the original opening amounts and derives current balances from ledger entries. Transaction deletion is permanent after confirmation. Use disposable data until recovery has passed device verification.

## Day 3 development update

Finance → Plans adds savings allocations, recurring bills, subscriptions and debts. Weekly and custom budgets join monthly limits. Overview gains day-by-day spending and upcoming payments. Reminder scheduling and automatic expense entries are optional. The database upgrades to version 3. No production signing or device qualification has taken place.

## Day 4 development source · December 14, 2026

Planner adds projects, task lists, filters, recurring tasks, bulk updates, undo, checklists, note links, small files and due-day reminders. Projects can reference ledger entries. Database version 4 upgrades existing tasks in place. Rebuild the native development client before testing.

## Day 5 development source · December 14, 2026

Planner adds Calendar and Alerts. Schedule recurring events and time blocks, see open tasks and bills, link projects, set multiple reminder times and review upcoming jobs. Database version 5 adds scheduling metadata and action history. Native Android notification delivery remains unverified.

## Day 6 development source · December 15, 2026

Added autosaving Markdown notes, checklist interaction, organization, attachments, linked records, archive, trash, restore and text exports. Added daily journaling, mood and calendar reviews, optional journal lock and grouped offline search. Version 6 retains existing note links. Android acceptance remains pending.

## Day 7 development build

Track daily and weekly habits, choose custom weekdays, review streaks and correct previous counts. Run Pomodoro, countdown or stopwatch sessions linked to a task or project. Review focus history, habit consistency and task progress in More → Insights. Existing calendar reminders stay separate. Schema version 7 upgrades locally.

## Day 8 development build

More and Quick add now open the professional workspace. Track clients, quotes, payments and project costs. Schedule interviews and follow-ups, link preparation tasks and notes, and attach contracts or résumés. Track learning goals with study tasks, resources and focus time. Database version 8 extends existing Planner records.

## Day 9 development build

Customize Today, adjust appearance and hide balances in More. Quick add supports reminders and savings contributions. Add an optional PIN, set the lock delay, create and export encrypted backups, restore from onboarding or settings, and export finance CSV or records JSON. This build requires an updated native Android client. Device qualification is pending.
