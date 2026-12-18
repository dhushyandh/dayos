# Implemented visual language

Newsreader medium and italic pair with DM Sans regular and semibold. Metro embeds the four font files. Parchment and espresso surfaces use darker terracotta and taupe for legibility. Interface tokens and image mappings live in src/shared/ui.tsx. Primary actions use a 53 dp minimum height and 16 dp corners. Secondary buttons use a 50 dp minimum and a fine border. Short choices use 44 dp minimum touch targets. Setup uses a single scrolling column and an optional system theme.

Use the desk for welcome and planning, Nilgiri tea hills for Today, the leather wallet for accounts and cloth journals for notes. The four original local WebP crops work offline. The Android icon uses a square crop of the hills. No separate reference image accompanied the brief.

## Page depth

Keep root tabs opaque. Blur the direct parent by 16 px, then tint the foreground background with 65% warm paper in light mode or 74% charcoal in dark mode. Foreground controls retain full opacity. Prefer a solid background for sensitive pages, when blur is unsupported or when the browser requests reduced transparency or forced colors.

## Form controls · December 17

Reserve solid espresso or warm peach for the primary action. Use outlined controls for secondary actions, a soft accent plus selection state for choices and a warning tint for destructive actions. OptionRow leads to a page and can show the current value. Group related fields in FormGroup. Keep captions visible while typing, with format hints separate from stored values. Field retains the complete accessibility label. Currency and date icons are visual cues only.

Short single-choice sets share a track. Use the measured width and font scale to lay out priority options in two rows on narrow devices. Keep longer lists readable without horizontal scrolling. Never rely on a color dot alone to convey a value.

Date fields accept eight digits in DD-MM-YYYY order. The calendar chevron reveals month navigation and honors the chosen first weekday. The selected day uses the accent color. Today has a separate tint. Dropdowns show the current value, a chevron and a checkmark on the selected row. Search appears for lists longer than seven.

The following is the design target. Gesture and device accessibility verification remain pending.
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


## Finance application

Keep the wallet illustration next to the active balance and preserve room for long amounts. A text tab row separates Overview, History and Budgets. Secondary account and category tools sit under Manage. The selected month controls reporting. Current account balances remain independent of the selected month. Spending limits use a terracotta progress bar and explicit remaining or over-budget text. History groups local dates and always labels the type of movement.

## Planning screens

The Plans tab groups Savings, Bills and Debts. Each uses a locally bundled wide WebP banner at approximately 3:1. A savings jar, a desk calendar and a shared ledger distinguish the sections. Goal markers support four glyphs and four palette colours. Text labels accompany progress, overdue state and budget status. Overview uses a compact daily bar chart and day navigation for exact amounts.

## Planner

Use the agenda still life for open tasks, the worktable for projects and the parked bicycle for completed work. Keep these local WebP illustrations decorative. Pair progress bars with counts and percentages. Retain text priorities, checkboxes and visible actions alongside gesture shortcuts.

## Calendar

Reuse the illustrated desk calendar in Planner and the desk still life in Alerts. A filled date identifies selection, a dot marks a scheduled day and text labels accompany category colours. Week starts on Monday. Dates have accessibility labels and a typed date alternative under Find. Verify narrow grid targets and large font wrapping on device.

## Notes and journal

Use the local cloth journals for the notebook and the bicycle scene for the personal journal. Keep the writing surface uncluttered by separating Write, Preview and Details. Use the existing title face for Markdown headings, a muted rule for quotes and monospace for fenced code. Underline literal search matches and expose the selected tab and checklist states to assistive technology.

## Productivity views

Habits uses the local rest illustration and Focus uses the desk scene. Retain the shared sheet controls and theme tokens. Numeric counts accompany progress indicators. The monthly grid supports reviewing individual days. Today keeps the live clock compact and opens the full timer for controls.

## Professional workspace

Reuse the local project, desk and books illustrations for freelance, applications and learning. Use the shared sheet, wrapping choice rows, themed fields and editorial heading for realized profit. Keep estimated profit and outstanding amounts labelled in text. Display payment and deadline dates beside their records.

## Day 9 accessibility and customization

Keep the warm paper and espresso surfaces. Accent choices have separate light and dark values. Compact mode tightens page and sheet spacing while retaining the 50 dp shared button minimum. Widget order uses explicit labelled up and down controls with disabled boundaries. Account masking replaces the displayed value and accessible text. Reduced motion removes sheet and tab transitions. Verify actual focus order, text scaling and contrast on device.

## Android mark

Daybreak is the primary DayOS mark. Its D frames a terracotta sun over a hillside. The launcher, notification, lock and splash surfaces retain this identity. Use the opaque launcher on parchment, transparent foreground and monochrome mask for adaptive icons, white notification silhouette and separate light and dark splash marks. Brand uses the configured display name in Newsreader. Retain the existing editorial landscapes within screens. Review circular and squircle masks and themed launcher tint on physical devices.

## Logo preferences

More → Appearance & dashboard offers Daybreak, Folio, Bloom, Stride, Orbit and Meridian. Each mark uses a light and a dark variant. The selected symbol appears in Today and About. Selection uses a labeled radio group with a check and outline. Each control is at least 84 × 96 dp. Symbol vectors are in assets/brand/vectors and mobile PNGs in assets/brand/symbols. Keep the adaptive foreground padding distinct from in-app art.

## Finance, Insights and navigation · December 18

Keep the dock in the tab layout so pages end above its touch targets. The pill tracks the measured tab strip. Respect system reduced motion, DayOS reduced motion and the local haptic preference. Icon labels remain available to TalkBack. Use circular coloured actions below the espresso balance card.

Use DayGrid for the isometric and flat views of the same calendar. Keep selection when changing projection. A date can also be reached with the previous and next controls. Never encode the amount only in colour. Use Ring for category shares and goal progress, Trend for small bar or area series and Deck for a swipeable set of cards with explicit controls. Silk layers SVG washes and curves behind cream text. Reuse Newsreader for the metric and DM Sans for context.

Wallet colours are local to an account on this device. The eye controls the shared visibility preference. No amounts belong in hidden chart descriptions or navigation labels.
