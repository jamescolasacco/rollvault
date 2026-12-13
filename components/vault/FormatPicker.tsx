"use client";

import { useContext, useMemo, useState } from "react";
import { filmFormats, formatChoices, formatSelection, frameSizes } from "@/lib/filmFormats";
import { HistoryContext } from "./MetadataHistory";
import { MetadataInput } from "./MetadataInput";

type Format = { filmFormat: string | null; frameSize: string | null };

export function FormatPicker({ value, onChange }: { value: Format; onChange: (next: Format) => void }) {
  const { filmFormat, frameSize } = value;
  const history = useContext(HistoryContext);
  const frames = useMemo(() => frameSizes(filmFormat), [filmFormat]);
  const [query, setQuery] = useState<string | null>(null);
  const [custom, setCustom] = useState(() => Boolean((filmFormat || frameSize) &&
    !formatChoices.some((item) => item.filmFormat === filmFormat && item.frameSize === frameSize)));
  const toggle = (
    <button
      type="button"
      className="-my-2 py-2 text-xs text-text-muted underline-offset-2 hover:text-text hover:underline"
      onClick={() => { setCustom(!custom); setQuery(null); }}
    >
      {custom ? "Use presets" : "Custom"}
    </button>
  );

  if (custom) {
    return (
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
        <MetadataInput name="filmFormat" label="Film format" catalog={filmFormats} value={filmFormat}
          placeholder="Format" onChange={(text) => onChange({ filmFormat: text || null, frameSize })} />
        <MetadataInput name="frameSize" label="Frame" catalog={frames} value={frameSize} action={toggle}
          filmFormat={filmFormat} placeholder="Dimensions" onChange={(text) => onChange({ frameSize: text || null, filmFormat })} />
      </div>
    );
  }

  return (
    <div className="min-w-0 sm:col-span-2">
      <input type="hidden" name="filmFormat" value={filmFormat ?? ""} />
      <input type="hidden" name="frameSize" value={frameSize ?? ""} />
      <MetadataInput
        name="formatChoice"
        label="Format & frame"
        value={query ?? [filmFormat, frameSize].filter(Boolean).join(" · ")}
        catalog={formatChoices}
        placeholder="35mm, 120, 6×7, half frame…"
        action={toggle}
        onBlur={() => setQuery(null)}
        onChange={(text, selection) => {
          setQuery(selection ? null : text);
          const pair = selection?.recent && history.formatPairs?.find((item) => item.name === text);
          onChange(pair ? { filmFormat: pair.filmFormat, frameSize: pair.frameSize } : formatSelection(text));
        }}
      />
    </div>
  );
}
