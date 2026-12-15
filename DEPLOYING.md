# Deploying RollVault

## Release from GitHub

Push the reviewed commits to [`main`](https://github.com/jamescolasacco/rollvault/commits/main) first. The VPS checkout tracks `origin/main`. Start with a clean working tree on `main`, run `git fetch origin main`, and check that `git rev-parse origin/main` matches the intended release. Stage and test that exact revision in a separate directory. At cutover, fetch again, verify the revision is unchanged, and run `git merge --ff-only origin/main`. This splits a fast-forward pull into two steps so the service only runs a tested commit. Verify `git rev-parse HEAD origin/main` prints the same commit twice after deployment.

## Upload size

Allow a 32 MiB request body at the reverse proxy for photo and cover uploads.
Each request carries one image of up to 30 MiB plus multipart form data.
The app limits form overhead to 64 KiB and avatars to 10 MiB.

## Original JPG downloads

Keep `.originals/` and `.staged-uploads/` outside the web root, on persistent
storage writable by the app. Back up `.originals/` along with SQLite and
`public/uploads/`. Allow space for full-resolution JPGs as well as previews.
Exclude `/api/photos/*/download` from any proxy caching or image transformation.

For a database without `Roll.allowDownloads` and `Photo.originalKey`, verify
backups, stop RollVault and run
`npx --no-install prisma db execute --schema prisma/schema.prisma --file prisma/roll-downloads.sql`
once. Skip this on new databases. Check integrity, foreign keys, row counts
and that existing rolls have downloads off. Regenerate the Prisma client
before building. Older builds can ignore the new columns.

For an existing database with `Roll.allowDownloads` but without
`Roll.downloadsSupported`, back up the database and images, stop the app and run
`npx --no-install prisma db execute --schema prisma/schema.prisma --file prisma/new-roll-downloads.sql`
once. This marks every roll present at cutover as ineligible, turns off any
existing download links and leaves photos and files intact. Check that existing
rolls have both flags off. New rolls support downloads by default and still
require an explicit opt-in to share files. Skip this step on new databases.

## Automatic export date upgrade

If `PRAGMA table_info("Roll")` shows no `autoExportBatchId` column, back up the
database and uploads, stop RollVault and apply [auto-export-date.sql](prisma/auto-export-date.sql)
once with `npx --no-install prisma db execute --schema prisma/schema.prisma --file prisma/auto-export-date.sql`.
The nullable column leaves every existing roll unchanged and is safe for older builds.
Check integrity, foreign keys and row counts, then start the new build with its regenerated client.

## Profile roll order upgrade

Regenerate the Prisma client before building. Check `PRAGMA table_info("User")`
to choose the upgrade for an existing vault.

- If `profileRollOrder` is missing, use `prisma/profile-roll-order.sql`.
- If its default is `'created'`, use `prisma/profile-roll-order-default.sql`.
  All profiles with the former default move to newest roll date first.
  The original setting did not distinguish a manual return to Recently added.
  Existing date choices stay in place.
- If its default is `'newest'`, skip both scripts.

Back up the database and uploads, stop RollVault, then run
`npx --no-install prisma db execute --schema prisma/schema.prisma --file <selected-file>`.
Check SQLite integrity, foreign keys and row counts before restarting.

## Profile links upgrade

For existing vaults without the optional `User.profileLinks` column, back up SQLite and uploads, stop RollVault and apply [profile-links.sql](prisma/profile-links.sql) once with `npx --no-install prisma db execute --schema prisma/schema.prisma --file prisma/profile-links.sql`. Verify SQLite integrity and unchanged row counts. Regenerate the Prisma client before building. New databases include this column automatically. Older builds ignore it.

## Film format upgrade

Existing vaults upgrading from `23ca338` need two optional text columns on Roll.
After backing up and stopping RollVault, run `npx --no-install prisma db execute --schema prisma/schema.prisma --file prisma/film-format.sql` once against the existing database before starting the new build. Verify both columns with `PRAGMA table_info("Roll")`. Skip this step on new databases created from the updated schema. No reset or backfill is needed. Older builds can safely ignore the new columns.

## Digital rolls upgrade

For an existing SQLite database with the film format columns, back up the database and uploads, stop RollVault, and apply [digital-rolls.sql](prisma/digital-rolls.sql) once with `npx --no-install prisma db execute --schema prisma/schema.prisma --file prisma/digital-rolls.sql`. Skip this step for databases created with the new schema. The transaction adds `isDigital` (defaults to false), `sensorFormat` and `dateTaken` to Roll. Verify the columns with `PRAGMA table_info("Roll")` and check existing roll counts before starting the updated build. Older builds can ignore the new columns.

## Per-photo digital details

After the digital rolls upgrade, back up the database and uploads and stop RollVault. Apply [photo-details.sql](prisma/photo-details.sql) once with `npx --no-install prisma db execute --schema prisma/schema.prisma --file prisma/photo-details.sql`. Skip this on a new database created from the current schema. The migration adds eight optional Photo fields and a gallery visibility preference. It copies existing digital roll metadata to those photos and preserves the original roll records. Verify SQLite integrity and unchanged row counts, then start the build with its regenerated Prisma client.

## Prepare

1. Identify the running service's working directory, Node version, database URL, uploads directory, and port. Do not print secrets into logs. A relative SQLite URL such as `file:./dev.db` resolves inside `prisma/`.
2. Make a private SQLite online backup (for example, `sqlite3 prisma/dev.db ".backup '/private/backup/rollvault.db'"`) and back up `public/uploads` and `.originals`. Verify the backup with `PRAGMA quick_check`. Never copy an active SQLite database with a simple file copy.
3. Build in a separate directory at the release revision with `npm ci --include=dev`, `npx --no-install prisma generate`, and `npm run build`. Use a disposable database for staging. Do not run a second app against the live database for testing.
4. Check the new homepage, demo, and login on a separate loopback port before replacing the running build. Keep the old code, dependencies, and build available for rollback.
5. Stop only the RollVault service, switch code and build, retain the existing environment, database and uploads in place, and restart. Verify the public homepage, a known public profile, and redirection from the signed-out vault.
6. To roll back this release, switch the code, dependencies, and build back together, then restart. **Do not restore an older database over new user activity.**

## Account lifecycle

The Node server sweeps expired, unverified signups once per minute. Login and signup also check for expiry. Cleanup skips verified users and legacy accounts with rolls or archives. No external scheduler or cron secret is used. An offline server cannot delete accounts until it runs again.

Configure Resend with a verified sending domain, EMAIL_FROM and RESEND_API_KEY. Use the public HTTPS origin for APP_BASE_URL and NEXTAUTH_URL. Test delivery to a mailbox you control before promising users that mail is arriving.
