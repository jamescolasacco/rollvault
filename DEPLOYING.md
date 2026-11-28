# Deploying RollVault

The account and accessibility release based on c77057a has **no database schema changes**.
Do not run Prisma reset, db push, a seed, or an image backfill for this release.
Existing sessions require one fresh sign-in. No SMS or cron configuration is needed.

## Prepare

1. Identify the running service's working directory, Node version, database URL, uploads directory, and port. Do not print secrets into logs. A relative SQLite URL such as `file:./dev.db` resolves inside `prisma/`.
2. Make a private SQLite online backup (for example, `sqlite3 prisma/dev.db ".backup '/private/backup/rollvault.db'"`) and back up `public/uploads`. Verify the backup with `PRAGMA quick_check`. Never copy an active SQLite database with a simple file copy.
3. Build in a separate directory at the release revision with `npm ci --include=dev`, `npx --no-install prisma generate`, and `npm run build`. Use a disposable database for staging. Do not run a second app against the live database for testing.
4. Check the new homepage, demo, and login on a separate loopback port before replacing the running build. Keep the old code, dependencies, and build available for rollback.
5. Stop only the RollVault service, switch code and build, retain the existing environment, database and uploads in place, and restart. Verify the public homepage, a known public profile, and redirection from the signed-out vault.
6. To roll back this code-only release, switch the code, dependencies, and build back together, then restart. **Do not restore an older database over new user activity.**

## Account lifecycle

The Node server sweeps expired, unverified signups once per minute. Login and signup also check for expiry. Cleanup skips verified users and legacy accounts with rolls or archives. No external scheduler or cron secret is used. An offline server cannot delete accounts until it runs again.

Configure Resend with a verified sending domain, EMAIL_FROM and RESEND_API_KEY. Use the public HTTPS origin for APP_BASE_URL and NEXTAUTH_URL. Test delivery to a mailbox you control before promising users that mail is arriving.
