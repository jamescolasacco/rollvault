"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { earlierDay } from "@/lib/photoCapture";
import { startInitialUpload } from "@/components/vault/initialUpload";
import { CollectionPicker } from "./CollectionPicker";
import { createRollWithPhotos, createRoll } from "@/app/actions/roll";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { SwitchField } from "@/components/ui/Switch";
import { DownloadSwitch } from "@/components/vault/DownloadSwitch";
import { RollMetadataFields, type RollMetadata } from "@/components/vault/RollMetadataFields";

export function NewRollControls() {
  const router = useRouter();
  const selection = useRef<ReturnType<typeof startInitialUpload> | null>(null);
  const [count, setCount] = useState(0);
  const [ready, setReady] = useState(0);
  const [settled, setSettled] = useState(false);
  const [firstDay, setFirstDay] = useState<string | null>(null);
  const [exportEdited, setExportEdited] = useState(false);
  function choose(files: File[]) {
    selection.current?.cancel();
    setCount(files.length);
    setReady(0);
    setSettled(false);
    setFirstDay(null);
    selection.current = files.length
      ? startInitialUpload(files, (day) => {
          setReady(n => n + 1);
          setFirstDay(current => earlierDay(current, day));
        }, () => setSettled(true))
      : null;
  }
  useEffect(() => {
    const leave = () => selection.current?.cancel();
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [details, setDetails] = useState<RollMetadata>({
    isDigital: false, showPhotoDetails: true, sensorFormat: null, dateTaken: null,
    filmStock: null, filmFormat: null, frameSize: null, iso: null, camera: null, lens: null, lab: null, dateDeveloped: null,
  });
  const [listed, setListed] = useState(true);
  const [allowDownloads, setAllowDownloads] = useState(false);
  const digital = details.isDigital;
  const [error, action, pending] = useActionState(async (previous: string | null, data: FormData) => {
    // The preview can still be changing. Let the server use saved photos,
    // while treating an intentional clear as a manual choice too.
    if (digital) {
      if (exportEdited) data.set("manualExportDate", "1");
      else data.delete("dateDeveloped");
    }
    const batch = selection.current;
    if (!batch) return createRoll(previous, data);
    batch.writeTo(data);
    const result = await createRollWithPhotos(data);
    if (result.error !== undefined) return result.error;
    batch.handOff(result.id, result.attached);
    selection.current = null;
    router.replace("/vault/rolls/" + result.id);
    return null;
  }, null);

  return (
    <form action={action} className="space-y-5 rounded-xl border border-line bg-surface-raised p-4 sm:p-6">
      <RollMetadataFields
        value={details}
        suggestedExportDate={digital && !exportEdited && count > 0 ? firstDay : undefined}
        onChange={(patch) => {
          if (digital && patch.isDigital === undefined && patch.dateDeveloped !== undefined) {
            setExportEdited(true);
          }
          setDetails((current) => ({ ...current, ...patch }));
        }}
        disabled={pending}
      >
        <CollectionPicker count={count} ready={ready} settled={settled} digital={digital} onChange={choose} disabled={pending} />
        <Field label={digital ? "Title (optional)" : "Title"}>
          {(props) => (
            <Input
              {...props}
              name="title"
              required={!digital}
              pattern={digital ? undefined : ".*\\S.*"}
              title={digital ? undefined : "Enter a title with at least one non-space character."}
              maxLength={120}
              readOnly={pending}
              placeholder={digital ? "Untitled collection" : "Summer in Kyoto"}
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
      </RollMetadataFields>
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
      <input type="hidden" name="allowDownloads" value={String(allowDownloads)} />
      <DownloadSwitch
        checked={allowDownloads}
        onCheckedChange={setAllowDownloads}
        disabled={pending}
      />
      {error && <p role="alert" className="text-sm text-critical">{error}</p>}
      <Button type="submit" variant="primary" size="lg" loading={pending} block>
        {pending ? "Creating…" : digital
          ? (count ? "Create and upload" : "Create collection")
          : "Load roll"}
      </Button>
    </form>
  );
}
