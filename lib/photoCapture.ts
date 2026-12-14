import type { Photo, Prisma } from "@prisma/client";

// Keep this list small. It is also the allowlist for technical details a
// photographer may opt to share. Never pass the original tag block through.
export const PHOTO_CAPTURE_SELECT = {
  camera: true, lens: true, sensorFormat: true, iso: true, aperture: true,
  shutterSpeed: true, focalLength: true, dateTaken: true,
} satisfies Prisma.PhotoSelect;

export type PhotoCapture = Pick<Photo, keyof typeof PHOTO_CAPTURE_SELECT>;
export type CapturePatch = Partial<PhotoCapture>;

export function captureLine(photo: CapturePatch) {
  return [
    photo.camera, photo.lens,
    photo.focalLength && `${photo.focalLength}mm`,
    photo.aperture && `f/${photo.aperture}`,
    photo.shutterSpeed && `${photo.shutterSpeed}s`,
    photo.iso && `ISO ${photo.iso}`,
  ].filter(Boolean).join(" · ");
}

const decimal = /^(?:\d{1,8}(?:\.\d{1,8})?|\.\d{1,8})$/;

// Only update keys the photographer actually changed. Null means clear.
// Reject a bad batch before writing any of it.
export function parseCapturePatch(input: unknown): { data: CapturePatch } | { error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Invalid photo details." };
  const data: CapturePatch = {};
  for (const [field, value] of Object.entries(input)) {
    if (!Object.hasOwn(PHOTO_CAPTURE_SELECT, field)) return { error: "Unknown photo detail." };
    const key = field as keyof PhotoCapture;
    if (value === null || (typeof value === "string" && !value.trim())) {
      data[key] = null;
      continue;
    }
    if (typeof value !== "string" && !(key === "iso" && typeof value === "number")) {
      return { error: "Invalid photo detail." };
    }
    const text = String(value).trim();
    if (text.length > 120 || /\p{Cc}/u.test(text)) return { error: "Use up to 120 characters on one line." };
    switch (key) {
      case "camera":
      case "lens":
      case "sensorFormat":
        if (key === "sensorFormat" && text.length > 80) return { error: "Use up to 80 characters for the sensor format." };
        data[key] = text;
        break;
      case "iso":
        if (!/^\d+$/.test(text) || Number(text) < 1 || Number(text) > 2147483647) {
          return { error: "Use a positive whole number for ISO." };
        }
        data.iso = Number(text);
        break;
      case "dateTaken": {
        const date = new Date(text);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text.startsWith("0000") ||
          !Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== text) {
          return { error: "Enter a valid date taken." };
        }
        data.dateTaken = text;
        break;
      }
      case "shutterSpeed": {
        const speed = text.replace(/\s*(?:s|sec|seconds?|″|")$/i, "").replace(/\s*\/\s*/g, "/").replace(",", ".");
        const [a, b = "1", extra] = speed.split("/");
        if (extra !== undefined || !decimal.test(a) || !/^\d{1,8}$/.test(b) ||
            Number(b) < 1 || Number(b) > 10000000 || Number(a) <= 0 || Number(a) / Number(b) > 86400) {
          return { error: "Enter a shutter speed like 1/250 or 2 seconds." };
        }
        data.shutterSpeed = speed;
        break;
      }
      case "focalLength":
      case "aperture": {
        const raw = key === "focalLength" ? text.replace(/\s*mm$/i, "") : text.replace(/^[fƒ]\s*\/?\s*/i, "");
        const number = raw.replace(",", ".");
        if (!decimal.test(number) || Number(number) <= 0 || Number(number) > 100000) {
          return { error: key === "aperture" ? "Enter an aperture like f/2.8." : "Enter a focal length like 28mm." };
        }
        data[key] = number;
        break;
      }
    }
  }
  return Object.keys(data).length ? { data } : { error: "No changes to save." };
}

// Validated camera-local YYYY-MM-DD days sort chronologically as strings.
export function earlierDay(current: string | null, candidate?: string | null) {
  return candidate && (!current || candidate < current) ? candidate : current;
}

export function earliestCapture(photos: CapturePatch[]) {
  return photos.reduce<string | null>((first, p) => earlierDay(first, p.dateTaken), null);
}

// Older uploads kept Canon's literal EXIF model before it was in the catalog.
// Resolve it only in roll summaries. Keep saved overrides and leave cleared
// sensor fields on correctly identified cameras alone.
function summaryEquipment(photo: CapturePatch) {
  if (!photo.camera || !/^(?:Canon\s+)?(?:EOS\s+)?M50m2$/i.test(photo.camera)) return photo;
  return { ...photo, camera: "Canon EOS M50 Mark II", sensorFormat: photo.sensorFormat ?? "APS-C" };
}

// A mixed collection must never claim every frame was shot on the first
// camera. Only show shared equipment when it applies to the entire set.
export function collectionDetails(photos: CapturePatch[]) {
  const equipment = photos.map(summaryEquipment);
  function common(field: "camera" | "lens" | "sensorFormat") {
    const value = equipment[0]?.[field];
    return value && equipment.every((p) => p[field] === value) ? value : null;
  }
  const dateTaken = earliestCapture(photos);
  return { isDigital: true, camera: common("camera"), lens: common("lens"), sensorFormat: common("sensorFormat"), dateTaken };
}
