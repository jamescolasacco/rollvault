-- Upgrade vaults where the original column default was 'created'.
-- Replace only the preference column, keeping User and its foreign keys intact.
BEGIN IMMEDIATE;
ALTER TABLE "User" RENAME COLUMN "profileRollOrder" TO "previousRollOrder";
ALTER TABLE "User" ADD COLUMN "profileRollOrder" TEXT NOT NULL DEFAULT 'newest';

-- Keep explicit date choices. On a repeat run, keep later choices of
-- Recently added too, since that value is no longer the default.
UPDATE "User" SET "profileRollOrder" = "previousRollOrder"
WHERE "previousRollOrder" <> 'created'
   OR (SELECT dflt_value FROM pragma_table_info('User')
       WHERE name = 'previousRollOrder') = quote('newest');

ALTER TABLE "User" DROP COLUMN "previousRollOrder";
COMMIT;
