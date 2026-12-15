"use client";

import { useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Undo2, X } from "lucide-react";
import type { GalleryPhoto } from "@/components/gallery/types";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input } from "@/components/ui/Field";
import { toast } from "@/components/ui/Toast";
import { digitalCameras, sensorFormats } from "@/lib/cameras";
import { sensorForCameraEdit } from "@/lib/digitalCamera";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { parseCapturePatch, type PhotoCapture } from "@/lib/photoCapture";
import { LensInput } from "./LensInput";
import { MetadataInput } from "./MetadataInput";

const labels = {
  camera: "Camera",
  lens: "Lens",
  sensorFormat: "Sensor format",
  dateTaken: "Date taken",
  iso: "ISO",
  aperture: "Aperture",
  shutterSpeed: "Shutter speed",
  focalLength: "Focal length",
} satisfies Record<keyof PhotoCapture, string>;

type Key = keyof PhotoCapture;
type Draft = Partial<Record<Key, string | null>>;
const keys = Object.keys(labels) as Key[];

// Blurring a metadata field closes its suggestions and recenters the dialog.
// Keep the button under the pointer until the click has actually landed.
function holdFieldFocus(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

// An omitted field has different values across this selection. A shared blank
// is distinct, so it never looks as if existing metadata has been erased.
function commonValues(photos: GalleryPhoto[]) {
  const result: Partial<Record<Key, string>> = {};
  for (const key of keys) {
    const first = photos[0][key] ?? null;
    if (photos.every((photo) => (photo[key] ?? null) === first)) {
      result[key] = String(first ?? "");
    }
  }
  return result;
}

export function PhotoDetailsDialog({
  photos, frame, onSaved, onClose,
}: {
  photos: GalleryPhoto[];
  frame: number;
  onSaved: (updates: (PhotoCapture & { id: string })[]) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();
  const [original] = useState(() => commonValues(photos));
  const [edits, setChanges] = useState<Draft>({});
  // Derive the preview so resetting the camera also removes its suggestion.
  const automatic = "sensorFormat" in edits ? undefined : sensorForCameraEdit(photos, edits.camera);
  const changes = automatic ? { ...edits, sensorFormat: automatic } : edits;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const bulk = photos.length > 1;
  const dirty = Object.keys(changes).length > 0;
  const cleared = keys.filter((key) => key in changes && !changes[key]?.trim());
  const value = (key: Key) => (key in changes ? changes[key] : original[key]) ?? "";

  function change(key: Key, text?: string | null) {
    setError("");
    setChanges((previous) => {
      const next = { ...previous };
      // Erasing a draft in a mixed field restores the individual values.
      // Only the explicit clear button supplies null for a mixed field.
      if (key === "sensorFormat" && next.camera && text !== undefined && original[key] !== undefined) {
        // A manual choice, including clearing a suggestion, wins over the camera.
        next[key] = text;
      } else if (text === undefined || text === original[key] || (original[key] === undefined && text !== null && !text.trim())) {
        delete next[key];
      } else {
        next[key] = text;
      }
      return next;
    });
  }

  function dismiss() {
    if (saving) return;
    if (!dirty) return onClose();
    confirm({
      title: "Discard changes?",
      consequence: "Your edits to the photo details will be lost.",
      confirmLabel: "Discard changes",
      cancelLabel: "Keep editing",
      onConfirm: onClose,
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!dirty || saving) return;
    const parsed = parseCapturePatch(changes);
    if ("error" in parsed) return setError(parsed.error);
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/photos/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: photos.map((photo) => photo.id), changes: parsed.data }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(result?.photos)) {
        throw new Error(result?.error || "Couldn’t save the photo details. Try again.");
      }
      onSaved(result.photos);
      toast.success(bulk ? `Updated ${photos.length} photos` : "Photo details saved");
      router.refresh();
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "Couldn’t save the photo details.");
    }
  }

  function field(key: Key, control: ReactNode, wide = false) {
    const mixed = original[key] === undefined;
    const changed = key in edits;
    const action = (changed ? "Reset " : "Clear ") + labels[key];
    return (
      <div key={key} className={cn("relative min-w-0 max-[360px]:col-span-2", wide && "col-span-2 sm:col-span-1")}>
        {control}
        {(key in changes || mixed || original[key]) && (
          <button
            type="button"
            className="absolute -top-2 right-0 flex h-7 min-w-7 items-center justify-end gap-1 text-xs text-text-muted hover:text-text"
            aria-label={action}
            title={action}
            onMouseDown={holdFieldFocus}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              change(key, changed ? undefined : null);
            }}
          >
            {changed ? <Undo2 size={14} /> : (
              <>
                {mixed && key === "dateTaken" && <span>Mixed</span>}
                <X size={14} />
              </>
            )}
          </button>
        )}
      </div>
    );
  }

  function placeholder(key: Key, example: string) {
    if (cleared.includes(key)) return "Cleared";
    return original[key] === undefined ? "Mixed" : example;
  }

  return (
    <>
      <Dialog
        open
        onOpenChange={(open) => { if (!open) dismiss(); }}
        title={bulk ? `Edit ${photos.length} photos` : `Frame ${frame} details`}
        description={bulk ? "Only edited fields change. Mixed values stay separate unless you replace or clear them." : undefined}
        size="lg"
        className="max-w-xl"
      >
        <form onSubmit={save}>
          {bulk ? (
            <div className="mb-5 flex items-center gap-1 overflow-hidden" aria-label="Selected photos">
              {photos.slice(0, 5).map((photo) => (
                <div key={photo.id} className="relative aspect-square w-16 shrink overflow-hidden rounded bg-surface-inset">
                  <Image src={imageSrc(photo, "thumb")} alt="" fill sizes="64px" className="object-cover" />
                </div>
              ))}
              {photos.length > 5 && <span className="shrink-0 px-2 text-sm text-text-muted">+{photos.length - 5}</span>}
            </div>
          ) : (
            <div className="mb-5 space-y-2">
              <div className="relative h-[clamp(6rem,22dvh,13rem)] overflow-hidden rounded bg-surface-inset">
                <Image src={imageSrc(photos[0], "display")} alt={`Frame ${frame}`} fill
                  sizes="(min-width: 576px) 528px, 100vw" className="object-contain" />
              </div>
              {!keys.some((key) => original[key]) && (
                <p className="text-sm text-text-muted">This photo has no camera details. You can add any you know.</p>
              )}
            </div>
          )}

          <fieldset disabled={saving} className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-5">
            {field("camera", (
              <MetadataInput name="camera" digital label={labels.camera} value={value("camera")} maxLength={120}
                placeholder={placeholder("camera", "Add camera")} catalog={digitalCameras}
                onChange={(text) => change("camera", text)} />
            ), true)}
            {field("lens", (
              <LensInput digital camera={value("camera")} value={value("lens")}
                placeholder={placeholder("lens", "Add lens")}
                onChange={(text) => change("lens", text)} />
            ), true)}
            {field("sensorFormat", (
              <MetadataInput name="sensorFormat" label={labels.sensorFormat} value={value("sensorFormat")}
                placeholder={placeholder("sensorFormat", "Add sensor format")} catalog={sensorFormats}
                onChange={(text) => change("sensorFormat", text)} />
            ), true)}
            {field("dateTaken", (
              <Field label={labels.dateTaken}>
                {(props) => <Input {...props} type="date" name="dateTaken" value={value("dateTaken")}
                  className="min-w-0" max="9999-12-31" min="0001-01-01"
                  onChange={(event) => change("dateTaken", event.target.value)} />}
              </Field>
            ), true)}
            {([
              ["iso", "e.g. 400", "numeric"],
              ["aperture", "e.g. f/2.8", "decimal"],
              ["shutterSpeed", "e.g. 1/250", "text"],
              ["focalLength", "e.g. 28 mm", "decimal"],
            ] as const).map(([key, example, inputMode]) => field(key, (
              <MetadataInput name={key} label={labels[key]} maxLength={24} inputMode={inputMode}
                value={value(key)} placeholder={placeholder(key, example)}
                onChange={(text) => change(key, text)} />
            )))}
          </fieldset>

          <div className="sticky bottom-0 -mx-4 mt-4 -mb-4 space-y-2 border-t border-line bg-surface-overlay p-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            {error ? <p role="alert" className="text-sm text-critical">{error}</p> : cleared.length > 0 && (
              <p role="status" className="text-xs text-text-muted">
                Clearing {cleared.map((key) => labels[key]).join(", ")}{bulk && ` on ${photos.length} photos`}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-1">
              <Button type="button" variant="ghost" onMouseDown={holdFieldFocus} onClick={dismiss} disabled={saving} className="h-11 px-3">Cancel</Button>
              <Button type="submit" variant="primary" onMouseDown={holdFieldFocus} loading={saving} disabled={!dirty} className="h-11 px-3">
                {saving ? "Saving…" : bulk ? `Apply to ${photos.length} photos` : "Save changes"}
              </Button>
            </div>
          </div>
        </form>
      </Dialog>
      {confirmDialog}
    </>
  );
}
