-- Existing vaults only. Profiles without links need no backfill.
BEGIN IMMEDIATE;
ALTER TABLE "User" ADD COLUMN "profileLinks" TEXT;
COMMIT;
