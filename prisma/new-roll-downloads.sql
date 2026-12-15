BEGIN IMMEDIATE;
ALTER TABLE "Roll" ADD COLUMN "downloadsSupported" BOOLEAN NOT NULL DEFAULT true;
-- Freeze the cutover once, independently of editable dates and photo changes.
UPDATE "Roll" SET "downloadsSupported" = false, "allowDownloads" = false;
COMMIT;
