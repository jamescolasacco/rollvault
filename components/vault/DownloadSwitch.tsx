"use client";

import { SwitchField } from "@/components/ui/Switch";

export function DownloadSwitch({
  checked,
  onCheckedChange,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled: boolean;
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
          </span>
        </>
      }
    />
  );
}
