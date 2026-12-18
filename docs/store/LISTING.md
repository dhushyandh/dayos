# DayOS · Google Play preparation

Draft for review. No submission, rating or approval has taken place.

## Short description

Plan tasks, track spending and build daily routines in one offline planner.

## Full description

Open Today to see your agenda, tasks, savings and habits. Choose which sections matter and arrange them in the order you use them.

Keep an account ledger, record expenses and transfers, and set money aside for a goal. Connect payments to freelance projects and see what is still due. DayOS records your entries. It does not connect to your bank or transfer funds.

Schedule an interview, prepare with a focus session and keep notes alongside the work. Search across records, review your journal and choose light, dark or system appearance.

Your records live on your device. No online account is required. Create an encrypted backup and keep a verified copy outside the app. Recovery needs the original passphrase. Portable backups have an 8 MiB limit before encryption. Optional device profile details and photos stay on the installation.

## Release notes

Personalize your dashboard, manage savings targets, edit a local profile and control reminder categories. Review or clear notification history separately from active reminders.

## Store assets and declarations

- The feature graphic is 1024 × 500. The launcher design is in assets/brand. Confirm the final name and brand artwork, then export the approved store icon.
- The web-qa directory contains browser captures with disposable demonstration records, simulated native services and an external preview frame. They are for design review only. Capture actual candidate screens on a test device under controlled conditions. Keep screenshot protection in shipping builds.
- Before answering Data safety, inventory the final release manifest, native libraries and network traffic. Check profile photos, contact details, financial data, journal, attachments, notification content, diagnostic sharing, third-party providers and backups. Distinguish device-only processing from transfers off the device. Check every bundled SDK. Avoid declaring zero collection without checking the release artifact.
- Complete the rating questionnaire from shipping features. Review user-entered content, file selection, external links, system sharing and whether any user-to-user functionality, ads or purchases exist. Do not self-assign a rating.
- Publish a reviewed privacy policy at a stable public URL. Supply an approved publisher identity and support address. Review all native and transitive license notices before distribution.

## Android review

Retain Expo SDK 54 for this candidate. Android prebuild emits compile and target SDK 36. Check the final APK and any later Play bundle against the current [target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878) and [16 KB page-size guidance](https://developer.android.com/guide/practices/page-sizes). Check all shipped 64-bit libraries including SQLCipher, Hermes and libsodium. ELF and ZIP alignment alone cannot establish runtime compatibility. Test installation and launch on a 16 KB environment.
