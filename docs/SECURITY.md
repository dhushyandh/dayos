# Security boundary

First start creates 32 random bytes with Expo Crypto and stores the hex key in Android SecureStore. Existing database files with missing keys block startup. The application checks cipher_version before schema access. Android backup is disabled. A screen capture guard and private reminder channel are configured. Verify all protections in the target binary.

The app opens SQLCipher before the optional PIN or biometric UI gate. This protects normal UI entry. It cannot protect against a compromised OS or debug process. Keep external encrypted copies. A lost device key blocks startup and the app will not silently recreate the database.

Before release, review native logs, intent routing, secure window coverage including modals, authentication races, hardware enrollment changes and export paths. Test cancellation, denied permissions, tampering and device restart. Never distribute debug credentials as release keys.

## Financial reminders

Financial reminders are opt-in. Scheduled content avoids account names, amounts, payee names, goal names and notes. Budget messages include the threshold percentage. Job identifiers contain record IDs and time values, which Android can retain outside SQLCipher. Revoking permission suppresses new scheduling and clears finance jobs on reconciliation. Check lock-screen visibility, permission revocation and cancellation on a real device.

## Task data

Task attachments are stored as base64 inside SQLCipher. The picker may create a temporary plaintext copy in app cache. Cleanup runs in a finally block for cache paths, but process termination may interrupt cleanup. The source document remains with its provider. Reminder text omits task and project names. Test picker cancellation, process death and device lock before release.

## Notification actions

Android channels use private visibility. Requests carry generic content and an identifier, without event titles, locations, amounts or task text. Android can retain opaque record IDs, categories and times. Notification taps are resolved from the local database after unlock. Unknown IDs are ignored. Mark complete opens task review and Mark paid opens the existing payment confirmation flow. No payment or task mutation is executed from an untrusted notification payload. Snooze and Dismiss change scheduling only. Verify cold and warm starts with biometric lock enabled on a device.

## Journal and note exports

Journal entries share SQLCipher protection with the rest of the database. The optional biometric check controls UI access. It does not create a second encryption key. Protected journal text is excluded from global queries and quick add requires verification. Protected review content hides on navigation blur or background. Verify native biometric prompts, screen capture restrictions, background transitions and enrollment changes before storing sensitive writing.

The note picker uses the task attachment limits and cache cleanup. Attachments stay in the database as text or base64. Explicit Markdown and plain text export writes the title and body through Android's directory picker. These files leave the encrypted database. The original file provider and destination may retain their own copies. No journal fields are exported by this action.

## Habit and focus privacy

Habit logs, timer intervals and links stay in the encrypted app database. Local alert text omits habit names, task titles and project names. Android still receives timing and opaque identifiers. Verify lock-screen behavior with disposable records before release.

## Professional records

The encrypted database contains client contact details, applications, salaries, project terms, contracts and résumés. Attachments use the document picker and the existing cache cleanup pattern. PDF export writes an unencrypted copy to a user-selected folder. Removing the attachment does not remove exported copies. Application and resource links accept HTTP and HTTPS and open outside DayOS on request.

## Day 9

PINs are 6–12 digits. A random ID encrypted with a separate PIN domain and fresh salt and nonce is stored in SecureStore. The SQLCipher policy records only its reference and retry state. Five failures start a 30-second delay, doubling to 15 minutes. Device time influences the delay. Leaving the app locks immediately by default or after 1, 5 or 15 minutes. The lock checks elapsed time on return. A completed biometric prompt from a previous background epoch cannot unlock the new session.

Use the backup passphrase independently of the PIN. A protected journal requires authentication before creating a backup or replacing the current profile. Recovery credentials unlock the archived journal data. Exported CSV, JSON, Markdown and plain text can be read outside the app. Masking balances is a display preference only. Native security, memory limits and picker lifecycle need physical verification.

The avatar picker requests JPEG or PNG, limits the source to 512 KiB and four megapixels, validates a signature prefix, and attempts removal of the picker copy within the cache directory. No metadata stripping or guaranteed forensic deletion is claimed. The avatar is stored in the encrypted database and excluded from portable archives. Verify provider cancellation, lock transitions and malformed images on Android. The diagnostics share action includes only app name, version, build, platform, OS and schema version. No contact destination is prefilled.

## Android biometric gate

Expo Local Authentication uses Android's system prompt. Android chooses the enrolled modality. The supported-type list supplies the subtitle only because manufacturer feature flags can be incomplete. The existing Android Class 2 or stronger policy is retained. A device credential alone is insufficient. The DayOS PIN remains a separate local route with its existing retry policy. No biometric template is stored by DayOS.

The app keeps one verification in flight. A 45-second deadline, background event or unmount cancels the request. A late result cannot be used to change the setting or unlock the app. Changing an existing biometric setting requires a successful prompt in both directions. The sign-in screen retains an explicit unlock button. Enrollment is opened only on request and never grants access by itself.

## Write Assist

Keep disabled by default. Use only the public HTTPS function URL in Expo. The Gemini key belongs in Vercel. Require a separate high-entropy private access code, stored in SecureStore on Android and as a sensitive server environment variable. Never log it, include it in backups, put it in the bundle, or forward it to Gemini. Rotate exposed codes. Review Google and hosting provider processing, retention and logging before enabling a deployment. Treat returned text as untrusted content. Review it before insertion, especially Markdown links. The API has no account or persistent user store. Instance limits are secondary to shared ingress and provider quotas. Confirm both before activation. Do not ship a populated endpoint until the live consent and abuse checks in backend/README.md pass.
