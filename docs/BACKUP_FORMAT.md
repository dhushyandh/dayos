# DayOS archive v1 · database schema 9

A .dayos file contains ASCII fields separated by dots. The prefix contains DayOS, 1, a random 16-byte salt and a random 24-byte nonce. The last field is the ciphertext with its authentication tag. Binary fields use canonical unpadded URL-safe base64. The prefix is authenticated as additional data. Unknown versions, malformed lengths and noncanonical encodings fail closed.

src/core/vault.ts uses react-native-libsodium for Argon2id v1.3 (three passes, 64 MiB, 32-byte output) and XChaCha20-Poly1305. The archive is a single authenticated message with at most 8 MiB of UTF-8 JSON before encryption. This replaces the earlier streaming proposal because this native binding exposes single-message AEAD. There is no streaming or partial restore. Large collections need a future format. Benchmark memory and elapsed time on low-memory phones. The recovery passphrase must be 12–256 characters. It is not saved. Losing it prevents recovery.

## Contents

The payload includes the schema number and ordered arrays of rows for each application table derived from the shipped migration definitions. It includes preferences, history, journal and attachments. Device PIN state, backup history and device keys stay local. The biometric flag is cleared in transit. FTS tables, views and triggers come from the app. The encrypted file is decrypted and compared before saving, then read back. Local copies are stored in private document storage. Uninstalling removes them.

## Restore

1. Bound input before decryption. Authenticate and require the supported schema. Populate an isolated in-memory SQLite database created with trusted migrations. Never execute input SQL.
2. Check column shape, values, known singleton settings, schedules, references, attachment limits, project ownership, allocations, integrity and an exact comparison with the supplied rows. Rebuild FTS. Report the record count and ask before replacing anything.
3. On an existing profile, encrypt a safety copy with the entered recovery passphrase, save it locally and read it back. Compare its authenticated contents with a fresh snapshot inside the write transaction. Abort if the database changed.
4. Replace rows inside one SQLite transaction on the destination connection, under its existing SQLCipher key. Temporarily remove local triggers to avoid duplicated defaults and activity. Recreate them, rebuild FTS, verify rows and constraints, retain destination lock settings and preserve any existing journal gate. An exception rolls back DDL and DML together. There is no file swap.
5. Reload the profile and remount Home after unlocking. Normal reconciliation refreshes native reminders and processes overdue timers and payment plans. Recheck permissions and protection on a new device. Backup reminders are in-app prompts on Today.

Host tests exercise real SQLite and libsodium via its JS wrapper. Encrypted migration/reopen uses host SQLCipher separately. Android picker behavior, native crypto compatibility, crash recovery, physical storage limits and actual notification delivery remain unverified.

## Database revision 10 compatibility

Portable v1 remains at schema 9. Migration 10 adds only installation data. New profile contact fields, occupation, bio, photo, local defaults, notification delivery preferences and read markers remain on the installation. Existing portable preferences are unchanged. Importing a different owner does not expose the prior owner's local profile. Protect the original installation until recovery is verified.

Capture preflights stored attachment bytes and reads rows in pages of 32. The final message is still bounded at 8 MiB including JSON overhead. Plain JSON export now omits journal, recent search and file tables before reading them. The export may contain private notes and financial records. Paging cannot guarantee acceptable Android peak memory.
