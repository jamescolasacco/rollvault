"use client";

import { useRef, type ReactNode } from "react";
import { Camera, Film } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { cameraCatalog } from "@/lib/cameras";
import { filmStocks } from "@/lib/filmStocks";
import { SwitchField } from "@/components/ui/Switch";
import type { SuggestionField } from "@/lib/metadataSearch";
import { FormatPicker } from "./FormatPicker";
import { LensInput } from "./LensInput";
import { MetadataInput } from "./MetadataInput";

export type RollMetadata = Record<SuggestionField, string | null> & {
  isDigital: boolean;
  showPhotoDetails: boolean;
  iso: number | null;
  dateDeveloped: string | null;
  dateTaken: string | null;
};

const labs = [{ name: "Home", aliases: ["self developed", "DIY"] }];
const modes = [
  { name: "Film", digital: false, Icon: Film },
  { name: "Digital", digital: true, Icon: Camera },
];

export function RollMetadataFields({
  value, onChange, disabled, children, suggestedExportDate,
}: {
  value: RollMetadata;
  onChange: (patch: Partial<RollMetadata>) => void;
  disabled?: boolean;
  suggestedExportDate?: string | null;
  children?: ReactNode;
}) {
  const { isDigital } = value;
  const automaticISO = useRef(value.iso === null);
  // Keep each medium's date while switching back and forth in an unsaved draft.
  const otherDate = useRef<string | null>(null);
  const lastFilmCamera = useRef(value.isDigital ? null : value.camera);
  const filmDraft = useRef({ camera: value.isDigital ? null : value.camera,
    iso: value.isDigital ? null : value.iso, lens: value.isDigital ? null : value.lens });

  function changeMedium(digital: boolean, fromSearch = false) {
    if (digital === isDigital) return;
    if (digital) {
      filmDraft.current = {
        camera: fromSearch ? lastFilmCamera.current : value.camera, iso: value.iso, lens: value.lens,
      };
    }
    const dateDeveloped = otherDate.current;
    otherDate.current = value.dateDeveloped;
    onChange({ isDigital: digital, dateDeveloped, ...(!digital && filmDraft.current) });
  }

  const rollDate = (
    <Field label={isDigital ? "Export date" : "Date developed"}
      hint={isDigital && suggestedExportDate !== undefined
        ? "Uses the earliest capture date from your first upload. Shown on the roll." : undefined}>
      {(props) => (
        <Input {...props} name="dateDeveloped" type="date" min="0001-01-01" max="9999-12-31"
          className="min-w-0" value={value.dateDeveloped ?? (isDigital ? suggestedExportDate : null) ?? ""}
          onChange={(event) => onChange({ dateDeveloped: event.target.value || null })}
        />
      )}
    </Field>
  );

  return (
    <fieldset className="min-w-0 space-y-4" disabled={disabled}>
      <legend className="sr-only">Capture</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface-inset p-1">
        {modes.map(({ name, digital, Icon }) => (
          <label key={name} className="relative cursor-pointer">
            <input type="radio" name="isDigital" value={String(digital)}
              checked={isDigital === digital} onChange={() => changeMedium(digital)}
              className="peer sr-only" />
            <span className="flex min-h-10 items-center justify-center gap-2 rounded-md text-sm font-medium text-text-muted transition-colors hover:text-text peer-checked:bg-surface-active peer-checked:text-text peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-focus">
              <Icon aria-hidden size={16} className={digital === isDigital ? "text-accent" : undefined} />
              {name}
            </span>
          </label>
        ))}
      </div>
      {children}
      {isDigital ? (
        <>
          {rollDate}
          <input type="hidden" name="showPhotoDetails" value={String(value.showPhotoDetails)} />
          <SwitchField
            label="Show photo details in gallery"
            description={value.showPhotoDetails
              ? "Viewers can see each photo’s equipment, settings and date."
              : "Camera settings and capture dates are hidden in the gallery."}
            checked={value.showPhotoDetails}
            disabled={disabled}
            onCheckedChange={(showPhotoDetails) => onChange({ showPhotoDetails })}
          />
        </>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <MetadataInput
            name="camera"
            label="Camera"
            value={value.camera}
            catalog={cameraCatalog(false)}
            placeholder="Canon AE-1"
            onChange={(camera, selection) => {
              if (selection?.isDigital) return changeMedium(true, true);
              if (selection) lastFilmCamera.current = camera;
              onChange({ camera: camera || null });
            }}
          />
          <LensInput value={value.lens} digital={false} camera={value.camera}
            onChange={(lens) => onChange({ lens: lens || null })} />
          <MetadataInput
            name="filmStock"
            label="Film stock"
            value={value.filmStock}
            catalog={filmStocks}
            placeholder="Kodak Portra 400"
            onChange={(name, selection) => onChange({
              filmStock: name || null,
              ...(automaticISO.current && { iso: selection?.iso ?? null }),
            })}
          />
          <MetadataInput name="iso" label="Box speed (ISO)" boxSpeed inputMode="numeric"
            value={value.iso?.toString() ?? ""} placeholder="400"
            onChange={(text) => {
              automaticISO.current = !text;
              onChange({ iso: text ? Number(text) : null });
            }}
          />
          <FormatPicker value={value} onChange={onChange} />
          <MetadataInput
            name="lab"
            label="Developed at"
            value={value.lab}
            catalog={labs}
            placeholder="Home / lab name"
            onChange={(lab) => onChange({ lab: lab || null })}
          />
          {rollDate}
        </div>
      )}
    </fieldset>
  );
}
