import type { Prisma } from "@prisma/client";

const fields = {
  title: 120,
  description: 600,
  filmStock: 80,
  camera: 80,
  lens: 80,
  lab: 80,
} as const;

type RollPatch =
  | { error: string }
  | { data: Prisma.RollUpdateInput; archiveIds?: string[] };

/** Missing fields are preserved. Only explicit nulls or empty text clear a field. */
export function parseRollDetails(body: unknown): RollPatch {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Invalid roll details." };
  }
  const input = body as Record<string, unknown>;
  const data: Prisma.RollUpdateInput = {};
  for (const field of Object.keys(fields) as (keyof typeof fields)[]) {
    const value = input[field];
    if (value === undefined) continue;
    if (value !== null && typeof value !== "string") {
      return { error: "Invalid roll details." };
    }
    const text = value?.trim() ?? "";
    if (text.length > fields[field]) {
      return { error: `Use at most ${fields[field]} characters for ${field === "filmStock" ? "film stock" : field}.` };
    }
    if (field === "title") {
      if (!text) return { error: "A roll needs a title." };
      data.title = text;
    } else {
      data[field] = text || null;
    }
  }

  if (input.showOnProfile !== undefined) {
    if (typeof input.showOnProfile !== "boolean") return { error: "Invalid visibility setting." };
    data.showOnProfile = input.showOnProfile;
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

  if (input.dateDeveloped !== undefined) {
    const date = input.dateDeveloped;
    if (date === null || date === "") data.dateDeveloped = null;
    else if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const parsed = new Date(date);
      // JavaScript silently moves e.g. February 30 into March.
      if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) {
        return { error: "Enter a valid development date." };
      }
      data.dateDeveloped = parsed;
    } else {
      return { error: "Enter a valid development date." };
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
