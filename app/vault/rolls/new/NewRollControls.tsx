"use client";

import { useActionState, useState } from "react";
import { createRoll } from "@/app/actions/roll";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { SwitchField } from "@/components/ui/Switch";
import { RollMetadataFields, type RollMetadata } from "@/components/vault/RollMetadataFields";

export function NewRollControls() {
  const [error, action, pending] = useActionState(createRoll, null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [details, setDetails] = useState<RollMetadata>({
    isDigital: false, sensorFormat: null, dateTaken: null,
    filmStock: null, filmFormat: null, frameSize: null, iso: null, camera: null, lens: null, lab: null, dateDeveloped: null,
  });
  const [listed, setListed] = useState(true);

  return (
    <form action={action} className="space-y-5 rounded-xl border border-line bg-surface-raised p-4 sm:p-6">
      <Field label="Title">
        {(props) => (
          <Input
            {...props}
            name="title"
            required
            pattern={".*\\S.*"}
            title="Enter a title with at least one non-space character."
            autoFocus
            maxLength={120}
            readOnly={pending}
            placeholder="Summer in Kyoto"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        )}
      </Field>
      <Field label="Description">
        {(props) => (
          <Textarea
            {...props}
            name="description"
            rows={2}
            maxLength={600}
            readOnly={pending}
            placeholder="Shot over ten days walking Gion at golden hour."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        )}
      </Field>
      <RollMetadataFields
        value={details}
        onChange={(patch) => setDetails((current) => ({ ...current, ...patch }))}
        disabled={pending}
      />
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
      {error && <p role="alert" className="text-sm text-critical">{error}</p>}
      <Button type="submit" variant="primary" size="lg" loading={pending} block>
        {pending ? "Loading roll…" : "Load roll"}
      </Button>
    </form>
  );
}
