"use client";

import { useState } from "react";
import { formatChoices, formatSelection } from "@/lib/filmFormats";
import { Field, Input } from "@/components/ui/Field";
import { MetadataInput } from "./MetadataInput";

type Format = { filmFormat: string | null; frameSize: string | null };

export function FormatPicker({ value, onChange }: { value: Format; onChange: (next: Format) => void }) {
  const { filmFormat, frameSize } = value;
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
        <Field label="Film format">
          {(props) => <Input {...props} name="filmFormat" maxLength={80} value={filmFormat ?? ""}
            placeholder="Format" onChange={(e) => onChange({ filmFormat: e.target.value || null, frameSize })} />}
        </Field>
        <div className="relative min-w-0">
          <div className="absolute right-0 top-0">{toggle}</div>
          <Field label="Frame">
            {(props) => <Input {...props} name="frameSize" maxLength={80} value={frameSize ?? ""}
              placeholder="Dimensions" onChange={(e) => onChange({ frameSize: e.target.value || null, filmFormat })} />}
          </Field>
        </div>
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
          onChange(formatSelection(text));
        }}
      />
    </div>
  );
}
