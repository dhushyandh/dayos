# DayOS — Personal Life Management System

## ROLE & OBJECTIVE

Act as a senior mobile application engineer, software architect, professional UI/UX designer, database engineer, security engineer and QA specialist.

Build a premium, production-ready Android application called **DayOS — Your Personal Operating System**.

DayOS is a comprehensive personal life management application that combines financial management, daily planning, productivity, personal knowledge, freelance management and career development into a single interconnected ecosystem.

This is a real application intended for everyday personal use, not a prototype, demonstration or portfolio-only project.

The application must be completely offline-first, lightweight, secure, scalable, maintainable and professionally designed.

---

# 1. DEVELOPMENT DEADLINE

Development duration: 10 days.

- Start date: December 15, 2026.
- Final release deadline: December 24, 2026.
- Planned daily development budget: approximately 5 hours.
- Final deliverable: signed, tested and installable Android APK.

Manage development time efficiently.

Do not waste time repeatedly generating existing functionality, rewriting working code, installing unnecessary dependencies or making architectural changes without justification.

Divide development into clearly defined daily phases.

Complete implementation by Day 9 and reserve Day 10 for production testing, optimization, bug fixing and APK generation.

If development falls behind schedule, prioritize mandatory functionality and defer non-essential enhancements. Never compromise data integrity, security or core functionality.

---

# 2. CORE PRODUCT PRINCIPLES

- Completely offline-first.
- No mandatory internet connectivity.
- No mandatory account registration.
- No external backend required.
- No paid infrastructure.
- No advertisements.
- No unnecessary telemetry.
- User owns and controls all personal data.
- Persistent local database.
- Reliable offline notifications.
- Fast startup and smooth navigation.
- Lightweight APK.
- Modular and scalable architecture.
- Professional and consistent UI/UX.
- Real functionality instead of placeholders.
- All modules should communicate with each other.
- Future-ready architecture for optional cloud synchronization.

The application must remain fully functional in airplane mode.

---

# 3. TECHNOLOGY STACK

## Mobile application

- React Native
- Expo with a stable, compatible SDK
- TypeScript and TSX exclusively
- Expo Router
- Hermes JavaScript engine
- Native Android development builds

Do not use JSX or JavaScript for application source code unless a configuration tool explicitly requires it.

## Database and persistence

- Expo SQLite
- Drizzle ORM
- SQLite WAL mode
- SQLite foreign key constraints
- SQLite FTS5 full-text search
- SQLCipher database encryption using compatible native configuration
- Version-controlled database migrations

SQLite must be the single source of truth for persistent application data.

## State management

- Zustand for global UI state and transient preferences
- TanStack Query where useful for reactive repository queries and cache invalidation
- React Hook Form
- Zod validation

Do not duplicate persistent database state unnecessarily inside Zustand.

## UI and interactions

- NativeWind or a centralized typed styling system
- React Native Reanimated
- React Native Gesture Handler
- React Native Bottom Sheet
- Lucide React Native icons
- FlashList for large datasets where appropriate
- React Native SVG
- Lightweight chart visualization
- Expo Haptics

Use React Native Skia only if advanced visualization requirements justify its native dependency and APK cost.

## Native capabilities

- Expo Notifications
- Expo SecureStore
- Expo LocalAuthentication
- Expo FileSystem
- Expo DocumentPicker
- Expo ImagePicker
- Expo Sharing
- Expo Print for optional PDF exports
- Expo Font
- Expo SplashScreen
- Expo Calendar for optional device calendar integration
- date-fns for date and time calculations

## Testing and development

- ESLint
- Prettier
- TypeScript strict mode
- Jest
- React Native Testing Library
- Maestro for end-to-end testing
- Git and GitHub
- GitHub Actions for automated checks
- EAS Build or local Gradle release builds

Use compatible dependency versions. Verify Expo compatibility before installation.

Avoid unnecessary libraries and overlapping dependencies.

---

# 4. SOFTWARE ARCHITECTURE

Use a feature-based modular architecture with clean separation of concerns.

Architecture layers:

1. Presentation layer — screens, navigation and UI components.
2. Application layer — use cases, hooks and orchestration.
3. Domain layer — entities, business rules and repository contracts.
4. Data layer — repositories, database queries and persistence.
5. Infrastructure layer — notifications, security, backups, files and platform services.

Business logic must not be tightly coupled to UI components.

Keep the architecture practical. Do not introduce unnecessary abstractions for simple functionality.

## Recommended folder structure

```text
dayos/
├── app/
│   ├── _layout.tsx
│   ├── (onboarding)/
│   ├── (tabs)/
│   │   ├── _layout.tsx
│   │   ├── index.tsx
│   │   ├── finance/
│   │   ├── planner/
│   │   ├── notes/
│   │   └── more/
│   ├── (modals)/
│   ├── tasks/
│   ├── savings/
│   ├── habits/
│   ├── focus/
│   ├── freelance/
│   ├── career/
│   ├── journal/
│   ├── search/
│   └── settings/
│
├── src/
│   ├── features/
│   │   ├── onboarding/
│   │   ├── dashboard/
│   │   ├── finance/
│   │   ├── savings/
│   │   ├── budgets/
│   │   ├── subscriptions/
│   │   ├── tasks/
│   │   ├── projects/
│   │   ├── calendar/
│   │   ├── reminders/
│   │   ├── notes/
│   │   ├── habits/
│   │   ├── focus/
│   │   ├── freelance/
│   │   ├── career/
│   │   ├── journal/
│   │   ├── analytics/
│   │   └── settings/
│   │
│   ├── core/
│   │   ├── database/
│   │   │   ├── schema/
│   │   │   ├── migrations/
│   │   │   ├── client.ts
│   │   │   └── initialization.ts
│   │   ├── notifications/
│   │   ├── security/
│   │   ├── backup/
│   │   ├── storage/
│   │   ├── search/
│   │   ├── events/
│   │   ├── recurrence/
│   │   └── sync/
│   │
│   ├── shared/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── theme/
│   │   ├── utils/
│   │   ├── types/
│   │   ├── constants/
│   │   └── validation/
│   │
│   └── stores/
│
├── assets/
│   ├── fonts/
│   ├── icons/
│   └── images/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
├── AGENTS.md
├── README.md
├── drizzle.config.ts
├── app.config.ts
├── eas.json
├── tsconfig.json
└── package.json
```

Each complex feature may contain its own:

- Components
- Screens
- Hooks
- Services
- Repositories
- Schemas
- Types
- Use cases
- Tests

Expo Router route files should remain thin and delegate functionality to feature modules.

---

# 5. PROFESSIONAL UI/UX DESIGN SYSTEM

## Design identity

**Warm Editorial Minimalism**

Use the attached reference image as the primary visual inspiration.

The application should feel like a premium digital personal planner, not a corporate dashboard or generic AI-generated mobile application.

The design should be calm, sophisticated, editorial, tactile, organized and human-centered.

Take inspiration from premium journals, modern editorial typography, Things 3, Notion Calendar and carefully designed personal productivity applications.

Do not directly copy another application's branding.

## Light colour palette

- Application background: #F6F0E4 — Parchment
- Surface: #FCFAF5 — Warm Ivory
- Primary text: #29211D — Espresso
- Primary accent: #B96C50 — Terracotta
- Secondary text: #82796F — Warm Taupe
- Border: #E4DCD0 — Sand
- Primary button: #29211D
- Button text: #FCFAF5
- Muted surface: #EEE8DC

## Secondary accent palette

- Terracotta: #DDA58D
- Sage: #B4C2AD
- Sky: #ADCBD9
- Lavender: #B9AED5
- Clay: #D9C3A1

Use pastel accents for category indicators, progress rings, habit tracking, calendar events and subtle highlights.

Use darker accessible variants for text and interactive controls.

Do not use pastel colours for important text when contrast is insufficient.

## Dark colour palette

- Background: #1C1917
- Surface: #27221E
- Elevated surface: #322B26
- Primary text: #F4EDE2
- Secondary text: #B5A99C
- Border: #403730
- Accent: #DDA58D

Dark mode must retain the warm editorial identity rather than becoming a generic black interface.

## Typography

- Newsreader — editorial headings, dates and major titles.
- Newsreader Italic — selected dates and expressive highlights.
- DM Sans — body text, forms, navigation and controls.
- DM Sans with tabular figures — financial numbers and statistics.

Bundle fonts locally.

Use a consistent typography scale:

- Editorial date heading: 36–40sp.
- Screen title: 28–32sp.
- Financial balance: 28–32sp.
- Section title: 18–20sp.
- Body: 14–16sp.
- Metadata: 12–13sp.
- Navigation labels: 11–12sp.

Respect system font scaling.

## Layout rules

- Consistent 4dp spacing system.
- Screen horizontal padding of 16–20dp.
- Grouped list sections.
- Thin warm-grey separators.
- Rounded surfaces with restrained corner radii.
- Generous but purposeful whitespace.
- Clear visual hierarchy.
- Minimal shadows.
- Minimum 48dp touch targets.
- Proper keyboard handling.
- Proper Android safe-area handling.
- Responsive layouts for different Android screen sizes.
- Consistent icon sizes and alignment.
- Accessible colour contrast.

## Strict design restrictions

- No gradients.
- No excessive glassmorphism.
- No neon colours.
- No generic blue or green dashboard theme.
- No oversized cards.
- No unnecessary nested cards.
- No excessive decorative illustrations.
- No overlapping components.
- No excessive animations.
- No cluttered forms.
- No hardcoded colours scattered throughout components.
- No unnecessary horizontal scrolling.

## Interactions

- Smooth page transitions.
- Native bottom sheets.
- Swipe-to-complete tasks.
- Swipe actions for list items.
- Long-press contextual menus.
- Haptic feedback.
- Undo actions.
- Skeleton loading states where meaningful.
- Professional empty states.
- Clear validation and error messages.
- Reduced-motion accessibility support.

## Appearance customization

Provide a dedicated appearance settings screen.

Allow users to customize:

- Light, dark or system theme.
- Terracotta, sage, sky, lavender or clay accent.
- Airy or compact display density.
- Dashboard widget visibility.
- Dashboard widget ordering.
- Habit streak appearance: flame, number or ring.
- Animation preferences.
- Financial balance visibility.
- First day of the week.
- 12-hour or 24-hour time format.

Persist appearance preferences locally and apply them across all screens.

---

# 6. ONBOARDING

Create a minimal, elegant onboarding experience.

The user should be able to start using the application without registration or internet access.

Onboarding workflow:

1. Welcome to DayOS.
2. Enter display name.
3. Select currency, default INR.
4. Select preferred appearance.
5. Choose relevant productivity modules.
6. Optionally configure notification permissions.
7. Optionally enable biometric protection.
8. Create initial financial account or skip.
9. Enter the application.

Allow users to skip optional steps.

Do not force notification or biometric permissions.

Provide an option to restore an existing backup during onboarding.

Do not populate the production database with fake transactions, tasks or other mock data.

---

# 7. NAVIGATION

Use a clean five-item bottom navigation system:

1. Today
2. Finance
3. Planner
4. Notes
5. More

Provide a universal floating quick-add button without obstructing navigation or content.

The More screen should provide access to:

- Savings
- Budgets
- Subscriptions
- Habits
- Focus
- Freelance
- Career
- Journal
- Analytics
- Search
- Settings

Avoid creating separate bottom navigation tabs for every feature.

Hide bottom navigation when appropriate, such as during focused editing, full-screen notes or modal workflows.

Support notification deep links to relevant records.

---

# 8. TODAY — PERSONAL COMMAND CENTER

Build a useful daily home screen inspired by the attached editorial design.

Display:

- Current weekday.
- Large editorial date heading.
- Personalized greeting.
- Notification center.
- Daily task completion progress.
- Today's agenda.
- Upcoming reminders.
- Financial overview.
- Savings progress.
- Habit completion.
- Quick notes.
- Upcoming deadlines.
- Focus time.
- Daily review.

Allow the user to customize widget visibility and order.

Do not display every available module by default.

Prioritize actionable information.

Provide a universal quick-add bottom sheet containing:

- Expense
- Income
- Transfer
- Task
- Event
- Reminder
- Note
- Savings contribution
- Habit
- Focus session
- Journal entry

Quick actions should require minimal interaction.

---

# 9. FINANCE MANAGEMENT

Build a complete offline personal finance management system.

## Financial accounts

Support:

- Cash
- Bank accounts
- UPI-linked accounts
- Digital wallets
- Credit cards
- Custom accounts

Each account should support:

- Name
- Account type
- Opening balance
- Currency
- Optional icon and colour
- Current balance
- Transaction history
- Archive functionality

UPI should normally be treated as a payment method linked to an account rather than a separate balance, preventing double counting.

## Transactions

Support:

- Income
- Expense
- Account transfer
- Refund
- Adjustment

Transaction fields:

- Amount
- Account
- Category
- Payment method
- Date and time
- Description
- Tags
- Optional receipt attachment
- Optional linked project
- Optional recurrence rule

Features:

- Quick expense entry.
- Edit and delete transactions.
- Transaction duplication.
- Search and filtering.
- Date range selection.
- Monthly transaction history.
- Category management.
- Receipt attachments.
- Recurring transactions.
- CSV import and export.
- Transaction grouping by date.

Transfers must update both accounts atomically and must not be counted as income or expenses.

Financial balances must be calculated from actual stored records.

Never use floating-point arithmetic for money.

Store INR amounts as integer paise.

## Financial analytics

Provide:

- Total available balance.
- Monthly income.
- Monthly expenses.
- Net cash flow.
- Spending by category.
- Daily spending trend.
- Monthly comparisons.
- Average daily expenses.
- Account-wise balances.
- Upcoming financial obligations.
- Savings rate.

Use actual database queries and calculations.

Do not generate fake analytics.

---

# 10. BUDGET MANAGEMENT

Allow users to create:

- Monthly overall budgets.
- Category-specific budgets.
- Weekly budgets.
- Custom-period budgets.

Display:

- Allocated amount.
- Amount spent.
- Remaining amount.
- Utilization percentage.
- Days remaining.
- Spending trend.

Provide configurable notifications when spending reaches:

- 50% of budget.
- 80% of budget.
- 100% of budget.

Prevent duplicate budget notifications.

Provide monthly budget history and optional budget rollover.

---

# 11. SAVINGS AND FINANCIAL GOALS

Support multiple savings goals.

Examples:

- Emergency fund.
- Laptop purchase.
- Travel.
- Education.
- Personal purchases.

Goal fields:

- Name
- Target amount
- Current contribution
- Target date
- Priority
- Linked account
- Icon
- Colour
- Description

Features:

- Add contributions.
- Withdraw contributions.
- Contribution history.
- Progress visualization.
- Remaining amount.
- Estimated completion date.
- Suggested monthly contribution.
- Goal completion celebration.
- Savings reminders.

Clearly distinguish allocated savings from actual account transfers.

Do not double count money when calculating balances or net worth.

---

# 12. SUBSCRIPTIONS, BILLS AND DEBTS

Build a recurring financial obligations module.

Support:

- Software subscriptions.
- Hosting expenses.
- Domain renewals.
- Mobile recharge.
- Utility bills.
- Memberships.
- Loan installments.
- Money borrowed.
- Money lent.

Features:

- Billing cycle.
- Next payment date.
- Amount.
- Linked financial account.
- Renewal reminders.
- Payment history.
- Mark as paid.
- Automatic or manual transaction creation.
- Monthly subscription cost.
- Annual subscription cost.
- Active, paused and cancelled states.

Automatically generate upcoming reminders based on stored recurrence rules.

Ensure recurring transactions cannot be created twice for the same occurrence.

---

# 13. TASK AND PROJECT MANAGEMENT

Build a complete personal task management system.

Task fields:

- Title
- Description
- Status
- Priority
- Start date
- Due date
- Estimated duration
- Project
- Labels
- Reminder
- Recurrence
- Subtasks
- Linked notes
- Attachments

Task statuses:

- Inbox
- To do
- In progress
- Completed
- Cancelled

Features:

- Quick task creation.
- Today view.
- Upcoming view.
- Overdue view.
- Inbox.
- Completed history.
- Search and filters.
- Recurring tasks.
- Subtasks and checklists.
- Swipe to complete.
- Task duplication.
- Reordering.
- Bulk actions.
- Undo completion.
- Optional Kanban view.

## Projects

Support personal, freelance, education and work projects.

Project fields:

- Name
- Description
- Status
- Deadline
- Colour
- Icon
- Priority

Display project progress based on actual tasks.

Projects should connect to tasks, notes, events, reminders and financial transactions.

---

# 14. CALENDAR AND DAILY PLANNER

Create a complete offline calendar system.

Views:

- Day
- Week
- Month
- Agenda

Support:

- Events
- Meetings
- Appointments
- Interviews
- Time blocks
- Task deadlines
- Bill due dates
- Habit schedules
- Reminders

Event fields:

- Title
- Description
- Start date and time
- End date and time
- All-day option
- Location
- Category
- Colour
- Recurrence
- Notification preferences

Features:

- Date navigation.
- Today shortcut.
- Event editing.
- Recurring events.
- Multiple reminders.
- Time-block scheduling.
- Schedule conflict detection.
- Calendar search.
- Upcoming events.
- Optional Android device calendar integration.

Handle local time zones, all-day events and date changes correctly.

Store date-only values separately from absolute timestamps when appropriate.

---

# 15. OFFLINE NOTIFICATION SYSTEM

Notifications are a critical feature.

Use local Android notifications without requiring internet connectivity or remote push services.

Support:

- Task deadlines.
- Event reminders.
- Subscription renewals.
- Bill payments.
- Savings contributions.
- Habit reminders.
- Focus timer completion.
- Daily planning.
- Evening review.
- Overdue tasks.

Notification actions:

- Open
- Snooze
- Mark complete
- Mark paid
- Dismiss

Implement:

- Android notification channels.
- Notification permission handling.
- Exact alarm permission handling where required.
- Notification scheduling and cancellation.
- Notification reconciliation.
- Notification deep links.
- Duplicate notification prevention.
- Recurring reminder management.
- Notification history.
- Configurable quiet hours.
- Privacy-friendly lock-screen content.

Maintain persistent notification identifiers and scheduling state in SQLite.

When a task or event is edited or deleted, update or cancel its associated notifications.

Reconcile notifications after application startup, backup restoration, time changes and device reboot where platform capabilities allow.

Do not claim notifications are guaranteed after Android force-stop or under restrictive battery optimization.

Test notification behavior on a physical Android device using a development or release build.

---

# 16. NOTES AND PERSONAL KNOWLEDGE BASE

Build a lightweight, fast and professional notes system.

Features:

- Create and edit notes.
- Markdown formatting.
- Checklists.
- Folders.
- Tags.
- Pinned notes.
- Favourite notes.
- Archive.
- Trash.
- Restore.
- Autosave.
- Attachments.
- Search.
- Sort by creation or modification date.
- Link notes to tasks and projects.
- Export as Markdown or plain text.

Support formatting:

- Headings.
- Bold.
- Italic.
- Bullet lists.
- Numbered lists.
- Checklists.
- Code blocks.
- Links.
- Quotes.

Ensure notes are not lost when navigating away or closing the application.

Use app-private storage for attachments and maintain proper file references.

---

# 17. HABIT TRACKER

Build a habit tracker closely inspired by the attached reference image.

Habit fields:

- Name
- Description
- Icon
- Accent colour
- Frequency
- Selected weekdays
- Target
- Reminder time
- Start date

Support:

- Daily habits.
- Weekly habits.
- Custom weekday schedules.
- Count-based habits.
- Binary completion habits.

Features:

- One-tap completion.
- Undo completion.
- Daily completion progress.
- Current streak.
- Longest streak.
- Weekly progress.
- Monthly history.
- Calendar heatmap.
- Habit statistics.
- Pause and archive.
- Flame, number or ring streak appearance.

Separate habits scheduled for today from habits not scheduled for today.

Streak calculations must respect each habit's actual recurrence schedule.

Do not break a streak because a habit was not scheduled on a particular day.

---

# 18. FOCUS AND TIME MANAGEMENT

Build an offline focus workspace.

Support:

- Pomodoro timer.
- Custom countdown.
- Stopwatch.
- Short break.
- Long break.
- Study sessions.
- Work sessions.

Features:

- Link focus sessions to tasks or projects.
- Start, pause, resume and stop.
- Background-aware timer.
- Completion notifications.
- Focus history.
- Daily and weekly focus statistics.
- Configurable session durations.

Calculate timer progress from persisted timestamps rather than relying entirely on JavaScript intervals.

Ensure timer state can recover after the application is closed and reopened.

---

# 19. FREELANCE MANAGEMENT

Build a professional workspace for personal freelance business management.

## Clients

Fields:

- Client name
- Business name
- Phone
- Email
- Notes
- Status

## Freelance projects

Fields:

- Project name
- Linked client
- Description
- Quoted amount
- Start date
- Deadline
- Status
- Payment terms
- Project expenses

Features:

- Track quoted amount.
- Record advance payments.
- Record partial payments.
- Track outstanding payments.
- Track infrastructure expenses.
- Calculate project profit.
- Track project deadlines.
- Link tasks and notes.
- Store contract attachments.
- Payment reminders.
- Project activity history.

Project expenses may include:

- Hosting.
- Domains.
- Database services.
- Developer accounts.
- Software subscriptions.
- Other business expenses.

Client payments should create or link to actual financial income transactions.

Project expenses should create or link to actual financial expense transactions.

Avoid duplicate transaction records.

Distinguish actual realized profit from estimated project profit.

---

# 20. CAREER AND LEARNING WORKSPACE

Build a personal career management module.

## Job application tracker

Fields:

- Company
- Job role
- Job description
- Application date
- Application link
- Contact information
- Interview date
- Salary information
- Notes
- Status

Statuses:

- Interested
- Applied
- Screening
- Interview
- Assessment
- Offer
- Rejected
- Accepted

Features:

- Application history.
- Interview reminders.
- Follow-up reminders.
- Linked notes.
- Interview preparation tasks.
- Resume attachments.

## Learning management

Support:

- Skills.
- Learning goals.
- Roadmaps.
- Study topics.
- Study tasks.
- Study schedules.
- Progress tracking.
- Learning resources.
- Focus session integration.

---

# 21. PERSONAL JOURNAL

Create a private journal workspace.

Features:

- Daily entries.
- Markdown formatting.
- Mood selection.
- Daily highlights.
- Gratitude entries.
- Achievements.
- Personal reflections.
- Search and filters.
- Calendar-based history.
- Weekly and monthly reviews.

Use the same editorial design language.

Allow optional additional biometric protection for journal access.

---

# 22. UNIVERSAL SEARCH

Build a fast offline search experience using SQLite FTS5 where appropriate.

Search across:

- Transactions
- Accounts
- Tasks
- Projects
- Notes
- Calendar events
- Reminders
- Clients
- Freelance projects
- Job applications
- Journal entries

Features:

- Search suggestions.
- Recent searches.
- Category filters.
- Highlight matching text.
- Grouped results.
- Direct navigation to records.

Update search indexes consistently when records are created, edited or deleted.

Respect security restrictions for protected modules.

---

# 23. INTERCONNECTED MODULES

DayOS must behave like a single ecosystem, not a collection of unrelated tools.

Implement meaningful integrations:

- Task deadlines appear in the planner.
- Calendar events appear on the Today screen.
- Subscription renewals generate reminders.
- Savings contributions update goal progress.
- Freelance payments update finance records.
- Freelance project expenses update project profitability.
- Interview schedules appear in the calendar.
- Learning tasks appear in daily planning.
- Focus sessions contribute to productivity statistics.
- Notes can be linked to tasks and projects.
- Habits contribute to daily completion progress.
- Financial transactions update budgets.
- Upcoming bills appear in financial planning.

Use shared domain services and repository contracts.

Avoid duplicating records across modules when references or derived queries are sufficient.

Use database transactions for operations that update multiple related records.

---

# 24. ANALYTICS AND INSIGHTS

Build useful local analytics without AI APIs.

## Financial insights

- Monthly income and expenses.
- Spending category breakdown.
- Budget utilization.
- Savings progress.
- Upcoming financial obligations.
- Monthly subscription costs.
- Freelance income and expenses.
- Realized project profits.

## Productivity insights

- Task completion rate.
- Completed tasks per day.
- Overdue tasks.
- Habit consistency.
- Focus hours.
- Most productive days.
- Weekly progress.
- Learning progress.

Use simple, elegant charts consistent with the warm editorial design.

Avoid unnecessary 3D charts, excessive chart colours and heavy visualization libraries.

Calculate all analytics from actual local database records.

Provide understandable empty states when insufficient data exists.

---

# 25. DATABASE ENGINEERING

Design a normalized relational SQLite database.

Suggested tables:

- user_profile
- app_settings
- accounts
- transactions
- transaction_categories
- transaction_tags
- budgets
- savings_goals
- savings_contributions
- subscriptions
- recurring_transactions
- debts
- debt_payments
- projects
- tasks
- subtasks
- task_labels
- events
- recurrence_rules
- reminders
- notification_jobs
- notification_history
- notes
- note_folders
- tags
- note_tags
- attachments
- habits
- habit_logs
- focus_sessions
- clients
- freelance_projects
- project_payments
- project_expenses
- job_applications
- learning_goals
- learning_resources
- journal_entries
- dashboard_preferences
- backup_history
- activity_logs

Refine the final schema based on actual domain relationships.

Avoid unnecessary tables and duplicated financial records.

Database requirements:

- UUID primary keys.
- Foreign key constraints.
- Appropriate unique constraints.
- Indexed foreign keys.
- Indexed timestamps.
- Full-text search.
- WAL mode.
- Atomic transactions.
- Created and updated timestamps.
- Soft deletion where recovery or future synchronization requires it.
- Idempotent initialization.
- Versioned migrations.
- Data integrity checks.
- Safe migration failure handling.

Use integer paise for monetary values.

Use appropriate date-only representations and UTC timestamps.

Do not reset or destroy the database during application updates.

Do not store financial balances as independently editable values when they should be derived from transactions.

---

# 26. SECURITY AND PRIVACY

Implement production-oriented local security.

Features:

- Optional PIN lock.
- Biometric authentication.
- Configurable auto-lock timeout.
- Secure key storage.
- SQLCipher database encryption.
- Sensitive screen protection where supported.
- Financial balance hiding.
- Privacy-friendly notification content.
- Optional journal protection.
- App-private file storage.

Use Expo SecureStore for encryption keys and sensitive authentication material.

Never store plaintext PINs.

Use a suitable password-based key derivation mechanism for PIN verification and portable encrypted backups.

Use vetted cryptographic implementations.

Do not implement custom encryption algorithms.

Protect against accidental data exposure through logs, notifications and exports.

Handle biometric changes, key invalidation and recovery appropriately.

Clearly explain that forgetting recovery credentials may make encrypted data unrecoverable.

---

# 27. BACKUP, RESTORE AND DATA OWNERSHIP

Backup and restore are mandatory release features.

Support:

- Manual encrypted backups.
- Local backup history.
- Export to user-selected storage.
- Backup reminders.
- Full database restoration.
- Attachment restoration.
- Backup format versioning.
- Backup integrity validation.

A backup must include:

- Database records.
- User preferences.
- Appearance settings.
- Attachments.
- Required schema metadata.

Use portable encryption that does not depend exclusively on a device-specific SecureStore key.

Provide a secure recovery passphrase mechanism.

Before restoring:

1. Validate backup format.
2. Verify integrity.
3. Verify schema compatibility.
4. Create a safety backup.
5. Restore data transactionally where possible.
6. Rebuild search indexes.
7. Reconcile notification schedules.
8. Verify restored records and attachments.

Never overwrite existing user data silently.

Support:

- CSV exports.
- JSON exports.
- Markdown note exports.
- Optional PDF reports.

Provide clear warnings when exporting unencrypted sensitive data.

Do not require a cloud service.

Design an optional future synchronization interface without implementing unnecessary cloud infrastructure in version 1.

---

# 28. PERFORMANCE AND APK OPTIMIZATION

Target a lightweight Android release APK.

Aim for approximately 30–50 MB for an ARM64 device-specific APK where achievable.

Do not guarantee APK size without measuring the actual release build.

Requirements:

- Hermes engine.
- Release-mode optimization.
- R8 code shrinking.
- Android resource shrinking.
- Minimal native dependencies.
- Optimized fonts and assets.
- No bundled videos.
- No unnecessary high-resolution images.
- Lazy feature loading where supported.
- Efficient SQLite queries.
- Pagination for large datasets.
- Memoized expensive calculations.
- Efficient list rendering.
- Avoid unnecessary re-renders.
- Avoid heavy startup operations.
- Avoid loading every module during startup.
- Profile actual performance.

Optimize for ordinary Android devices with limited RAM.

Prefer native and lightweight solutions over unnecessary third-party SDKs.

---

# 29. APPLICATION SETTINGS

Provide a professionally organized settings screen.

Sections:

## Personalization

- Display name
- Profile preferences
- Theme
- Accent colour
- Display density
- Dashboard customization
- Date and time formats

## Finance

- Currency
- Default account
- Categories
- Budget preferences
- Financial privacy

## Notifications

- Notification permissions
- Reminder defaults
- Quiet hours
- Daily planning reminder
- Evening review reminder
- Notification channels

## Security

- PIN
- Biometrics
- Auto-lock
- Sensitive content protection

## Data management

- Backup
- Restore
- Export
- Import
- Storage usage
- Trash
- Delete all data

## About

- Application version
- Build number
- Privacy information
- Open-source licenses
- Developer information

Destructive operations must require explicit confirmation.

---

# 30. TEN-DAY DEVELOPMENT ROADMAP

## DAY 1 — December 15

Foundation and design system.

- Initialize project.
- Configure TypeScript strict mode.
- Establish folder architecture.
- Configure Expo Router.
- Implement SQLite and Drizzle.
- Establish database migration strategy.
- Configure database encryption early.
- Implement design tokens.
- Bundle typography.
- Build reusable UI components.
- Implement onboarding.
- Implement navigation.
- Establish backup format and security architecture.
- Create Android development build.
- Establish testing infrastructure.

Deliverable: stable, installable application foundation.

## DAY 2 — December 16

Personal finance.

- Accounts.
- Income.
- Expenses.
- Transfers.
- Categories.
- Transaction history.
- Quick expense entry.
- Search and filters.
- Financial calculations.
- Basic budgets.
- Financial overview.

Deliverable: complete offline expense and income tracker.

## DAY 3 — December 17

Financial planning.

- Savings goals.
- Contributions.
- Budget management.
- Subscriptions.
- Recurring financial obligations.
- Debt tracking.
- Financial analytics.
- Payment reminder integration.

Deliverable: integrated financial management system.

## DAY 4 — December 18

Tasks and projects.

- Tasks.
- Subtasks.
- Priorities.
- Labels.
- Projects.
- Recurrence.
- Today and upcoming views.
- Completion workflows.
- Project progress.

Deliverable: complete task and project management module.

## DAY 5 — December 19

Calendar and notifications.

- Calendar views.
- Events.
- Time blocking.
- Offline reminders.
- Notification channels.
- Notification actions.
- Snooze.
- Notification reconciliation.
- Deep links.
- Physical Android notification testing.

Deliverable: reliable offline planner and notification system.

## DAY 6 — December 20

Notes and knowledge.

- Notes.
- Markdown.
- Checklists.
- Folders.
- Tags.
- Attachments.
- Autosave.
- Journal.
- Trash and restore.
- Universal search.

Deliverable: complete personal knowledge workspace.

## DAY 7 — December 21

Habits and focus.

- Habit tracking.
- Recurrence.
- Streak calculations.
- Completion history.
- Focus timer.
- Pomodoro.
- Focus history.
- Productivity analytics.

Deliverable: personal productivity toolkit.

## DAY 8 — December 22

Professional workspace.

- Clients.
- Freelance projects.
- Payments.
- Project expenses.
- Profit tracking.
- Job application tracker.
- Interview scheduling.
- Learning goals.
- Cross-module integrations.

Deliverable: integrated professional workspace.

## DAY 9 — December 23

Integration, security and feature completion.

- Customizable dashboard.
- Universal quick-add.
- Appearance customization.
- PIN and biometric protection.
- Encrypted backup and restore.
- CSV and JSON exports.
- Cross-module validation.
- Accessibility review.
- UI consistency review.
- Integration testing.

Deliverable: feature-complete release candidate.

## DAY 10 — December 24

Production release.

- Freeze feature development.
- Resolve outstanding bugs.
- Run TypeScript checks.
- Run linting.
- Run unit and integration tests.
- Run critical end-to-end tests.
- Verify offline functionality.
- Verify database migrations.
- Verify financial accuracy.
- Verify backup restoration.
- Verify notification behavior.
- Optimize startup performance.
- Measure APK size.
- Generate signed Android release APK.
- Install and test on physical Android device.
- Document known limitations.
- Prepare release notes.

Deliverable: DayOS v1.0.0 signed Android APK.

---

# 31. RELEASE PRIORITIES

## P0 — Mandatory

- Offline database.
- Financial accounts.
- Income and expenses.
- Transfers.
- Budgets.
- Savings.
- Tasks.
- Calendar.
- Reminders.
- Offline notifications.
- Notes.
- Search.
- Security.
- Backup and restore.
- Consistent design system.
- Signed Android APK.

## P1 — High priority

- Subscriptions.
- Debt tracking.
- Habits.
- Focus timer.
- Freelance management.
- Career tracking.
- Journal.
- Productivity analytics.
- Dashboard customization.

## P2 — Optional if time permits

- Advanced Kanban.
- PDF reports.
- Advanced rich-text editing.
- Device calendar integration.
- Advanced data visualization.
- Additional animations.

## Future releases

- Android home-screen widgets.
- Optional cloud synchronization.
- Desktop companion.
- Multi-device synchronization.
- AI assistant.
- OCR receipt scanning.
- Bank SMS transaction detection.
- Voice-based quick capture.

Do not allow optional features to delay the mandatory release.

---

# 32. GIT AND DEVELOPMENT WORKFLOW

Use a stable main branch.

Create separate feature branches for major development phases.

Suggested branches:

```text
feat/core-foundation
feat/personal-finance
feat/financial-planning
feat/task-management
feat/calendar-notifications
feat/notes-knowledge
feat/habits-focus
feat/professional-workspace
feat/integration-security
release/v1.0.0
```

Before modifying existing code:

- Inspect repository status.
- Read existing documentation.
- Understand current implementation.
- Preserve working functionality.
- Avoid overwriting unrelated user changes.

Before merging:

- Run TypeScript checks.
- Run linting.
- Run relevant tests.
- Review database migrations.
- Verify functionality.
- Review UI consistency.

Use meaningful conventional commit messages.

Never merge broken code.

Never force-push or perform destructive Git operations without explicit approval.

---

# 33. PROJECT DOCUMENTATION AND AI CONTINUITY

Create and maintain:

```text
AGENTS.md
README.md
docs/
├── PRODUCT_REQUIREMENTS.md
├── ARCHITECTURE.md
├── DESIGN_SYSTEM.md
├── DATABASE_SCHEMA.md
├── DEVELOPMENT_ROADMAP.md
├── PROGRESS.md
├── TESTING.md
├── SECURITY.md
├── BACKUP_FORMAT.md
├── KNOWN_ISSUES.md
└── RELEASE_NOTES.md
```

AGENTS.md must contain permanent engineering instructions, architectural constraints, design requirements and development workflow.

PROGRESS.md must include:

- Current development day.
- Completed features.
- Pending features.
- Current branch.
- Important architectural decisions.
- Changed files.
- Database migration status.
- Test results.
- Known blockers.
- Next implementation steps.

Update documentation after each meaningful development session.

Every new AI session must read AGENTS.md, PROGRESS.md and relevant architecture documentation before making changes.

Documentation must accurately reflect actual implementation, not planned functionality presented as completed.

---

# 34. TESTING AND QUALITY ASSURANCE

Test critical business logic.

## Finance tests

- Income and expense calculations.
- Account transfers.
- Refunds.
- Budget utilization.
- Savings allocations.
- Recurring transaction deduplication.
- Project profitability.
- Transaction editing and deletion.

## Productivity tests

- Task completion.
- Recurring task generation.
- Habit streak calculations.
- Event recurrence.
- Focus timer recovery.
- Search indexing.

## Security and persistence tests

- Database initialization.
- Database migration.
- Data persistence after restart.
- PIN verification.
- Backup encryption.
- Backup restoration.
- Corrupted backup handling.
- Attachment recovery.

## Android integration tests

- Notification permissions.
- Notification delivery.
- Notification actions.
- Deep links.
- Keyboard behavior.
- Navigation.
- Background timer behavior.
- Offline operation.
- Release installation.

Do not claim a test has passed unless it was actually executed successfully.

Clearly distinguish automated test results from manual verification requirements.

---

# 35. STRICT IMPLEMENTATION RULES

- Do not generate placeholder screens and mark them complete.
- Do not use hardcoded production data.
- Do not create fake analytics.
- Do not leave buttons without functionality.
- Do not introduce unnecessary external APIs.
- Do not create a backend server for version 1.
- Do not require Firebase, Supabase or MongoDB.
- Do not silently remove existing features.
- Do not silently change the design system.
- Do not destroy existing user data.
- Do not install dependencies without checking compatibility.
- Do not ignore TypeScript errors.
- Do not suppress errors using unnecessary `any` types.
- Do not use fake loading states.
- Do not claim production readiness without verification.
- Do not overengineer simple features.
- Do not spend excessive time on explanations instead of implementation.
- Do not proceed to optional features while mandatory features remain broken.

Make practical engineering decisions and document important trade-offs.

If a requirement cannot be completed within the available time, report the blocker and propose a smaller production-safe implementation.

---

# 36. DAILY SESSION WORKFLOW

At the beginning of each development session:

1. Read AGENTS.md.
2. Read PROGRESS.md.
3. Inspect repository and current branch.
4. Identify the current development phase.
5. Review incomplete requirements.
6. Prepare a concise implementation plan.
7. Implement the assigned phase.
8. Run relevant checks and tests.
9. Fix discovered issues.
10. Update documentation.
11. Report actual completion status.

At the end of each session, provide:

- Completed functionality.
- Incomplete functionality.
- Changed files.
- Database changes.
- Test commands and results.
- Manual testing requirements.
- Known blockers.
- Git status.
- Next development phase.

Do not repeat the entire project specification in every session.

Use the available development time efficiently.

---

# 37. FINAL ACCEPTANCE CRITERIA

DayOS v1.0.0 is considered complete only when:

- Mandatory features work without internet.
- Data persists after application restart.
- Database migrations preserve existing data.
- Financial calculations are accurate.
- Transfers do not inflate income or expenses.
- Recurring operations do not create duplicates.
- Notifications are verified on Android under supported conditions.
- Backup and restore are verified.
- Security controls function correctly.
- All primary workflows are accessible.
- No broken navigation exists.
- No non-functional production buttons exist.
- No placeholder screens remain in mandatory modules.
- No hardcoded mock business data exists.
- The design system is consistent across screens.
- TypeScript checks pass.
- Relevant tests pass.
- Release APK builds successfully.
- The signed APK installs and launches on a physical Android device.
- Known limitations are documented.

---

# 38. INITIAL EXECUTION INSTRUCTION

Start with Day 1 only.

First inspect the current repository or initialize the project if it does not exist.

Establish the complete product documentation, architecture, database foundation, security strategy, design system, reusable components, onboarding and navigation.

Use the attached reference image as the primary UI/UX direction.

Implement actual working code rather than providing only architectural suggestions or sample snippets.

Make the application visually polished from the beginning.

Do not attempt to implement all modules in a single session.

At the end of Day 1, provide a working application foundation, actual verification results, remaining blockers and a concise handover for Day 2.

The final objective is to deliver a secure, lightweight, professional and genuinely useful personal operating system within the strict 10-day development schedule.

Begin implementation now.