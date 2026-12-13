import { cn } from "@/lib/cn";

export interface FilmMetaFields {
  filmStock?: string | null;
  filmFormat?: string | null;
  frameSize?: string | null;
  camera?: string | null;
  lens?: string | null;
  iso?: number | null;
  lab?: string | null;
}

/**
 * Film metadata, rendered as a quiet inline list.
 *
 * Group the film and format so compact cards still show the camera.
 */
export function FilmMeta({
  roll,
  className,
  limit,
  showLabels = false,
}: {
  roll: FilmMetaFields;
  className?: string;
  /** Truncate to the first N entries — used on dense list cards. */
  limit?: number;
  showLabels?: boolean;
}) {
  const entries: { label: string; value: string }[] = [];

  // Ordered by what identifies a roll fastest, because dense cards truncate
  // to the first two. ISO carries its own prefix — a bare "400" beside
  // "Superia 400" reads as a duplicated stock name rather than a speed.
  const film = [roll.filmStock, roll.filmFormat, roll.frameSize].filter(Boolean).join(" · ");
  if (film) entries.push({ label: "Film", value: film });
  if (roll.camera) entries.push({ label: "Camera", value: roll.camera });
  if (roll.lens) entries.push({ label: "Lens", value: roll.lens });
  if (roll.iso) entries.push({ label: "Speed", value: `ISO ${roll.iso}` });
  if (roll.lab) entries.push({ label: "Lab", value: roll.lab });

  if (entries.length === 0) return null;

  const shown = limit ? entries.slice(0, limit) : entries;

  return (
    <dl
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-text-faint sm:text-[11px]",
        className
      )}
    >
      {shown.map((entry, i) => (
        <div key={entry.label} className="flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]">
          {i > 0 && (
            <span aria-hidden className="text-text-faint/40">
              ·
            </span>
          )}
          <dt className={showLabels ? "text-text-faint" : "sr-only"}>{entry.label}</dt>
          <dd className="text-text-subtle">{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}
