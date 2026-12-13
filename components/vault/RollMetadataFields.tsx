"use client";

import { useMemo, useRef } from "react";
import { Field, Input } from "@/components/ui/Field";
import { filmCameras } from "@/lib/filmCameras";
import { filmStocks } from "@/lib/filmStocks";
import { filmFormats, frameSizes } from "@/lib/filmFormats";
import type { SuggestionField } from "@/lib/metadataSearch";
import { LensInput } from "./LensInput";
import { MetadataInput } from "./MetadataInput";

export type RollMetadata = Record<SuggestionField, string | null> & {
  iso: number | null;
  dateDeveloped: string | null;
};

const labs = [{ name: "Home", aliases: ["self developed", "DIY"] }];

export function RollMetadataFields({
  value, onChange, disabled,
}: {
  value: RollMetadata;
  onChange: (patch: Partial<RollMetadata>) => void;
  disabled?: boolean;
}) {
  // Only replace a speed filled by this form. An existing roll may have
  // been deliberately rated differently, so its saved ISO is protected.
  const automatic = useRef(value.iso === null);
  const sizes = useMemo(() => frameSizes(value.filmFormat), [value.filmFormat]);

  return (
    <fieldset className="min-w-0 rounded-lg border border-line p-4" disabled={disabled}>
      <legend className="label-mono px-1">Film details</legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetadataInput
          name="filmStock"
          label="Film stock"
          value={value.filmStock}
          catalog={filmStocks}
          placeholder="Kodak Portra 400"
          onChange={(name, selection) => onChange({
            filmStock: name || null,
            ...(automatic.current && { iso: selection?.iso ?? null }),
          })}
        />
        <Field label="Box speed (ISO)">
          {(props) => (
            <Input
              {...props}
              name="iso"
              type="number"
              inputMode="numeric"
              min={1}
              max={100000}
              value={value.iso ?? ""}
              onChange={(event) => {
                automatic.current = !event.target.value;
                onChange({ iso: event.target.value ? event.target.valueAsNumber : null });
              }}
              placeholder="400"
            />
          )}
        </Field>
        <MetadataInput
          name="filmFormat"
          label="Film format"
          value={value.filmFormat}
          catalog={filmFormats}
          placeholder="35mm, 120, 4×5…"
          onChange={(filmFormat, selection) => {
            const previous = value.frameSize;
            // Clear a known preset only on an explicit, incompatible format
            // selection. Keep custom sizes and partial typing intact.
            const incompatible = selection && previous && frameSizes(null).some((s) => s.name === previous)
              && !frameSizes(filmFormat).some((s) => s.name === previous);
            onChange({ filmFormat: filmFormat || null, ...(incompatible && { frameSize: null }) });
          }}
        />
        <MetadataInput
          name="frameSize"
          label="Frame size"
          value={value.frameSize}
          catalog={sizes}
          placeholder={value.filmFormat ? sizes[0]?.name ?? "Optional" : "35mm, 120, 6×7…"}
          onChange={(frameSize) => onChange({ frameSize: frameSize || null })}
        />
        <MetadataInput
          name="camera"
          label="Camera"
          value={value.camera}
          catalog={filmCameras}
          placeholder="Canon AE-1"
          onChange={(camera) => onChange({ camera: camera || null })}
        />
        <LensInput value={value.lens} onChange={(lens) => onChange({ lens: lens || null })} />
        <MetadataInput
          name="lab"
          label="Developed at"
          value={value.lab}
          catalog={labs}
          placeholder="Home / lab name"
          onChange={(lab) => onChange({ lab: lab || null })}
        />
        <Field label="Date developed">
          {(props) => (
            <Input
              {...props}
              name="dateDeveloped"
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              className="min-w-0"
              value={value.dateDeveloped ?? ""}
              onChange={(event) => onChange({ dateDeveloped: event.target.value || null })}
            />
          )}
        </Field>
      </div>
    </fieldset>
  );
}
