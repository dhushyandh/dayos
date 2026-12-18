# DayOS engineering agreement

Read this file, docs/PROGRESS.md, docs/ARCHITECTURE.md and the relevant requirements before changes. Inspect git status and branch. Follow the assigned day in docs/DEVELOPMENT_ROADMAP.md. Preserve unrelated edits. Keep main stable, work on feature branches and use conventional commits. Never force push, reset user data or merge unverified changes.

Keep Expo Router routes thin, strict TypeScript in app and src, Android Hermes and local SQLCipher. Use the SDK 58 compatibility table and check dependencies before installation. Keep business calculations and database transactions out of views. SQLite owns persisted truth. Use integer minor units, bound parameters, UUIDs, UTC timestamp integers, local calendar dates and append-only migrations. Treat lost keys as a recovery problem. Never silently recreate an existing database. Never log secrets or ship example records. Keep cloud access optional and outside v1.

Follow docs/DESIGN_SYSTEM.md, local artwork, accessible typography, restrained spacing, light and dark themes. Keep every visible action functional. Prioritize mandatory workflows. Add regression tests, run the checks in docs/TESTING.md, record actual results and pending device checks in PROGRESS.md. Review migrations, offline behavior and UI before merging. Never claim device verification based on a web render or JS export.

Read docs/PRODUCTION_AUDIT.md before release work. Database version 10 and portable archive schema 9 are intentionally distinct. Preserve the v1 table list, local-only fields and profile isolation. Run the legacy import, notification history and goal mutation tests. Never use browser captures as Android acceptance evidence. Keep store drafts private until publisher review.
