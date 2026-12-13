"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { SwitchField } from "@/components/ui/Switch";

export function NewRollControls() {
  const [listed, setListed] = useState(true);
  const { pending } = useFormStatus();

  return (
    <>
      <input type="hidden" name="showOnProfile" value={String(listed)} />
      <SwitchField
        checked={listed}
        onCheckedChange={setListed}
        disabled={pending}
        label="Show on public profile"
        description={
          listed
            ? "Visible on your profile as soon as you create it."
            : "Unlisted. Anyone with the roll link can still view it."
        }
      />
      <Button type="submit" variant="primary" size="lg" loading={pending} block>
        {pending ? "Loading roll…" : "Load roll"}
      </Button>
    </>
  );
}
