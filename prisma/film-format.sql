-- One-time upgrade for existing SQLite vaults. Older builds ignore both fields.
BEGIN IMMEDIATE;
ALTER TABLE "Roll" ADD COLUMN "filmFormat" TEXT;
ALTER TABLE "Roll" ADD COLUMN "frameSize" TEXT;
COMMIT;
