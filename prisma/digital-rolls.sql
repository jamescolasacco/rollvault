-- Apply once to a database that already has the film-format columns.
BEGIN IMMEDIATE;
ALTER TABLE "Roll" ADD COLUMN "isDigital" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Roll" ADD COLUMN "sensorFormat" TEXT;
ALTER TABLE "Roll" ADD COLUMN "dateTaken" DATETIME;
COMMIT;
