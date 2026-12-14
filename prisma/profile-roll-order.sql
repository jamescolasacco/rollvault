-- For vaults without a profile order setting.
BEGIN IMMEDIATE;
ALTER TABLE "User" ADD COLUMN "profileRollOrder" TEXT NOT NULL DEFAULT 'newest';
COMMIT;
