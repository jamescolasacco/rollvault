"use client";

import { useMemo, useRef } from "react";
import { Field, Input } from "@/components/ui/Field";
import { filmCameras } from "@/lib/filmCameras";
import { filmStocks } from "@/lib/filmStocks";
import { filmFormats, frameSizes } from "@/lib/filmFormats";
import type { SuggestionField } from "@/lib/metadataSearch";
import { MetadataInput } from "./MetadataInput";

export type RollMetadata = Record<SuggestionField, string | null> & {
  iso: number | null;
  dateDeveloped: string | null;
};

const lenses = [
  "50mm f/1.8", "50mm f/1.4", "35mm f/2", "28mm f/2.8", "35mm f/2.8",
  "50mm f/2", "40mm f/2.8", "85mm f/1.8", "24mm f/2.8", "35mm f/1.4",
  "28mm f/2", "35mm f/3.5", "40mm f/1.7", "45mm f/2", "50mm f/1.2",
  "55mm f/1.8", "58mm f/2", "75mm f/3.5", "80mm f/2.8", "105mm f/2.4",
  "105mm f/2.5", "135mm f/2.8", "135mm f/3.5", "200mm f/4",
].map((name) => ({ name }));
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
          placeholder={sizes.length ? sizes[0].name : "Optional"}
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
        <MetadataInput
          name="lens"
          label="Lens"
          value={value.lens}
          catalog={lenses}
          placeholder="50mm f/1.4"
          onChange={(lens) => onChange({ lens: lens || null })}
        />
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
