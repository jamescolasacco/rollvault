BEGIN IMMEDIATE;
ALTER TABLE "Roll" ADD COLUMN "allowDownloads" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Photo" ADD COLUMN "originalKey" TEXT;
CREATE UNIQUE INDEX "Photo_originalKey_key" ON "Photo"("originalKey");
COMMIT;
