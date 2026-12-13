-- Run once after digital-rolls.sql, on an existing vault only.
BEGIN IMMEDIATE;
ALTER TABLE "Roll" ADD COLUMN "showPhotoDetails" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Photo" ADD COLUMN "camera" TEXT;
ALTER TABLE "Photo" ADD COLUMN "lens" TEXT;
ALTER TABLE "Photo" ADD COLUMN "sensorFormat" TEXT;
ALTER TABLE "Photo" ADD COLUMN "iso" INTEGER;
ALTER TABLE "Photo" ADD COLUMN "aperture" TEXT;
ALTER TABLE "Photo" ADD COLUMN "shutterSpeed" TEXT;
ALTER TABLE "Photo" ADD COLUMN "focalLength" TEXT;
ALTER TABLE "Photo" ADD COLUMN "dateTaken" TEXT;

-- Original uploads are not retained. Seed existing digital photos from
-- their previous collection details, leaving the original rolls intact.
UPDATE "Photo" SET ("camera", "lens", "sensorFormat", "iso", "dateTaken") = (
  SELECT "camera", "lens", "sensorFormat", "iso",
    CASE WHEN typeof("dateTaken") IN ('integer', 'real')
      THEN date("dateTaken" / 1000.0, 'unixepoch') ELSE date("dateTaken") END
  FROM "Roll" WHERE "Roll"."id" = "Photo"."rollId"
) WHERE "rollId" IN (SELECT "id" FROM "Roll" WHERE "isDigital" = 1);
COMMIT;
