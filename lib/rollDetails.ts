import type { Roll } from "@prisma/client";

const fields = {
  title: 120,
  description: 600,
  filmStock: 80,
  filmFormat: 80,
  frameSize: 80,
  sensorFormat: 80,
  camera: 80,
  lens: 80,
  lab: 80,
} as const;

type EditableFields = Pick<Roll, keyof typeof fields | "iso" | "dateDeveloped" | "dateTaken" | "isDigital" | "showOnProfile" | "showPhotoDetails" | "allowDownloads">;
type RollPatch =
  | { error: string }
  | { data: Partial<EditableFields>; archiveIds?: string[] };

export function parseNewRoll(form: FormData):
  | { error: string }
  | { data: Partial<EditableFields> & { title: string } } {
  const digital = form.get("isDigital");
  if (digital !== null && digital !== "true" && digital !== "false") return { error: "Invalid roll type." };
  const titleInput = form.get("title");
  const parsed = parseRollDetails({
    isDigital: digital === "true",
    sensorFormat: form.get("sensorFormat"),
    dateTaken: form.get("dateTaken"),
    title: digital === "true" && (titleInput === null || (typeof titleInput === "string" && !titleInput.trim()))
      ? "Untitled collection" : titleInput,
    showPhotoDetails: form.get("showPhotoDetails") !== "false",
    allowDownloads: form.get("allowDownloads") === "true",
    description: form.get("description"),
    filmStock: form.get("filmStock"),
    filmFormat: form.get("filmFormat"),
    frameSize: form.get("frameSize"),
    camera: form.get("camera"),
    lens: form.get("lens"),
    lab: form.get("lab"),
    iso: form.get("iso"),
    dateDeveloped: form.get("dateDeveloped"),
    showOnProfile: form.get("showOnProfile") !== "false",
  });
  if ("error" in parsed) return parsed;
  const { title, ...rest } = parsed.data;
  if (!title) return { error: "A roll needs a title." };
  return { data: { title, ...rest } };
}

/** Missing fields are preserved except for fields excluded by an explicit medium choice. */
export function parseRollDetails(body: unknown): RollPatch {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Invalid roll details." };
  }
  const input = body as Record<string, unknown>;
  const data: Partial<EditableFields> = {};
  for (const field of Object.keys(fields) as (keyof typeof fields)[]) {
    const value = input[field];
    if (value === undefined) continue;
    if (value !== null && typeof value !== "string") {
      return { error: "Invalid roll details." };
    }
    const text = value?.trim() ?? "";
    if (text.length > fields[field]) {
      return { error: `Use at most ${fields[field]} characters for ${field.replace(/[A-Z]/g, (c) => " " + c.toLowerCase())}.` };
    }
    if (field === "title") {
      if (!text) return { error: "A roll needs a title." };
      data.title = text;
    } else {
      data[field] = text || null;
    }
  }

  if (input.showPhotoDetails !== undefined) {
    if (typeof input.showPhotoDetails !== "boolean") return { error: "Invalid photo visibility." };
    data.showPhotoDetails = input.showPhotoDetails;
  }

  if (input.showOnProfile !== undefined) {
    if (typeof input.showOnProfile !== "boolean") return { error: "Invalid visibility setting." };
    data.showOnProfile = input.showOnProfile;
  }

  if (input.allowDownloads !== undefined) {
    if (typeof input.allowDownloads !== "boolean") return { error: "Invalid download setting." };
    data.allowDownloads = input.allowDownloads;
  }

  if (input.iso !== undefined) {
    const iso = input.iso;
    if (iso === null || iso === "") data.iso = null;
    else if (
      (typeof iso === "number" || (typeof iso === "string" && /^\d+$/.test(iso))) &&
      Number.isInteger(Number(iso)) && Number(iso) > 0 && Number(iso) <= 100000
    ) {
      data.iso = Number(iso);
    } else {
      return { error: "Enter a whole ISO value between 1 and 100000." };
    }
  }

  // dateDeveloped holds the roll's development or export date. Capture dates
  // belong to the original exposure and remain independent.
  const rollDate = input.isDigital === true ? "export" : input.isDigital === false ? "development" : "roll";
  for (const field of ["dateDeveloped", "dateTaken"] as const) {
    const date = input[field];
    if (date === undefined) continue;
    const error = `Enter a valid ${field === "dateTaken" ? "capture" : rollDate} date.`;
    if (date === null || date === "") data[field] = null;
    else if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const parsed = new Date(date);
      // JavaScript silently moves e.g. February 30 into March.
      if (Number.isNaN(parsed.valueOf()) || parsed.getUTCFullYear() < 1 || parsed.toISOString().slice(0, 10) !== date) {
        return { error };
      }
      data[field] = parsed;
    } else {
      return { error };
    }
  }

  if (input.isDigital !== undefined) {
    if (typeof input.isDigital !== "boolean") return { error: "Invalid roll type." };
    data.isDigital = input.isDigital;
    if (data.isDigital) {
      data.filmStock = data.filmFormat = data.frameSize = data.lab = null;
    } else {
      data.sensorFormat = data.dateTaken = null;
    }
  }

  const archiveIds = input.archiveIds;
  if (archiveIds !== undefined) {
    if (!Array.isArray(archiveIds) || archiveIds.some((id) => typeof id !== "string" || !id)) {
      return { error: "Invalid archive selection." };
    }
    return { data, archiveIds: [...new Set<string>(archiveIds)] };
  }
  return Object.keys(data).length ? { data } : { error: "Nothing to update." };
}
