"use client";

import { MetadataInput } from "./MetadataInput";

export function LensInput({ value, onChange, digital, camera, placeholder }: {
  camera: string | null;
  digital: boolean;
  placeholder?: string;
  value: string | null;
  onChange: (name: string) => void;
}) {
  return (
    <MetadataInput name="lens" label="Lens" value={value} digital={digital}
      camera={digital ? camera : null} maxLength={digital ? 120 : 80}
      placeholder={placeholder ?? (digital ? "Canon RF 50mm f/1.8" : "Canon FD 50mm f/1.4")}
      onChange={(name) => onChange(name)} />
  );
}
