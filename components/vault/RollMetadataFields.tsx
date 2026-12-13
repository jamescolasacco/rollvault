"use client";

import { useRef } from "react";
import { Camera, Film } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { cameraCatalog, sensorFormats } from "@/lib/cameras";
import { filmStocks } from "@/lib/filmStocks";
import type { CatalogEntry, SuggestionField } from "@/lib/metadataSearch";
import { FormatPicker } from "./FormatPicker";
import { LensInput } from "./LensInput";
import { MetadataInput } from "./MetadataInput";

export type RollMetadata = Record<SuggestionField, string | null> & {
  isDigital: boolean;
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
  value, onChange, disabled,
}: {
  value: RollMetadata;
  onChange: (patch: Partial<RollMetadata>) => void;
  disabled?: boolean;
}) {
  const { isDigital } = value;
  // Keep both drafts available until save. Switching back shouldn't cost
  // someone a hand-rated ISO or a camera name they already entered.
  const automaticISO = useRef(value.iso === null);
  const automaticSensor = useRef(value.sensorFormat === null);
  const previous = useRef<{ camera: string | null; iso: number | null }>({ camera: null, iso: null });
  const lastCamera = useRef(value.camera);

  function changeMedium(digital: boolean, selection?: CatalogEntry) {
    const patch: Partial<RollMetadata> = {};
    if (digital !== isDigital) {
      patch.isDigital = digital;
      patch.iso = previous.current.iso;
      patch.camera = previous.current.camera;
      previous.current = { camera: selection ? lastCamera.current : value.camera, iso: value.iso };
    }
    if (selection) {
      patch.camera = selection.name;
      if (digital && (selection.name !== lastCamera.current || automaticSensor.current)) {
        patch.sensorFormat = selection.sensorFormat ?? null;
        automaticSensor.current = true;
      }
    }
    if (patch.camera !== undefined) lastCamera.current = patch.camera;
    onChange(patch);
  }

  const speed = (
    <Field label={isDigital ? "ISO" : "Box speed (ISO)"}>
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
            if (!isDigital) automaticISO.current = !event.target.value;
            onChange({ iso: event.target.value ? event.target.valueAsNumber : null });
          }}
          placeholder={isDigital ? "Optional" : "400"}
        />
      )}
    </Field>
  );
  const date = isDigital ? "dateTaken" : "dateDeveloped";

  return (
    <fieldset className="min-w-0 space-y-4 rounded-lg border border-line px-3 pb-4 sm:px-4" disabled={disabled}>
      <legend className="label-mono px-1">Capture</legend>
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
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        <MetadataInput
          name="camera"
          label="Camera"
          value={value.camera}
          catalog={cameraCatalog(isDigital)}
          placeholder={isDigital ? "Canon EOS R8" : "Canon AE-1"}
          onChange={(camera, selection) => {
            if (selection?.isDigital !== undefined) changeMedium(selection.isDigital, selection);
            else onChange({
              camera: camera || null,
              ...(isDigital && automaticSensor.current && { sensorFormat: null }),
            });
          }}
        />
        <LensInput value={value.lens} digital={isDigital} camera={value.camera}
          onChange={(lens) => onChange({ lens: lens || null })} />
        {isDigital ? (
          <MetadataInput
            name="sensorFormat"
            label="Sensor format"
            value={value.sensorFormat}
            catalog={sensorFormats}
            placeholder="Full frame, APS-C…"
            onChange={(sensor) => {
              automaticSensor.current = !sensor;
              onChange({ sensorFormat: sensor || null });
            }}
          />
        ) : (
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
        )}
        {speed}
        {!isDigital && (
          <>
            <FormatPicker value={value} onChange={onChange} />
            <MetadataInput
              name="lab"
              label="Developed at"
              value={value.lab}
              catalog={labs}
              placeholder="Home / lab name"
              onChange={(lab) => onChange({ lab: lab || null })}
            />
          </>
        )}
        <Field label={isDigital ? "Date taken" : "Date developed"} className={isDigital ? "sm:col-span-2" : undefined}>
          {(props) => (
            <Input {...props} name={date} type="date" min="0001-01-01" max="9999-12-31"
              className="min-w-0" value={value[date] ?? ""}
              onChange={(event) => onChange({ [date]: event.target.value || null })}
            />
          )}
        </Field>
      </div>
    </fieldset>
  );
}
