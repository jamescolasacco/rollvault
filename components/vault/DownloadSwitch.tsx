"use client";

import { SwitchField } from "@/components/ui/Switch";

export function DownloadSwitch({
  checked,
  onCheckedChange,
  disabled,
  missingOriginals = 0,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled: boolean;
  missingOriginals?: number;
}) {
  return (
    <SwitchField
      label="Allow downloads"
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      description={
        <>
          Let anyone with the roll link download full-resolution JPGs.
          <span aria-live="polite">
            {checked && (
              <span className="mt-1 block text-text-muted">
                Original JPGs retain any embedded GPS location and other metadata, even when photo details are hidden.
              </span>
            )}
            {checked && missingOriginals > 0 && (
              <span className="mt-1 block text-text-muted">
                {missingOriginals === 1
                  ? "To include one older photo, add its original JPG in the roll editor."
                  : `To include ${missingOriginals} older photos, add their original JPGs in the roll editor.`}
              </span>
            )}
          </span>
        </>
      }
    />
  );
}
