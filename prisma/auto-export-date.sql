-- Existing dates and undated collections are left as they were.
ALTER TABLE "Roll" ADD COLUMN "autoExportBatchId" TEXT;
