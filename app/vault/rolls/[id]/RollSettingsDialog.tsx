"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Camera, Loader2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input, Label, Textarea } from "@/components/ui/Field";
import { SwitchField } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/cn";
import { ALLOWED_IMAGE_MIME_TYPES, validateUploadFile } from "@/lib/uploadLimits";

export interface RollSettings {
  id: string;
  title: string;
  description: string | null;
  dateDeveloped: string | null;
  coverImage: string | null;
  showOnProfile: boolean;
  filmStock: string | null;
  camera: string | null;
  lens: string | null;
  iso: number | null;
  lab: string | null;
  archiveIds: string[];
}

export interface ArchiveOption {
  id: string;
  title: string;
  showOnProfile: boolean;
}

export function RollSettingsDialog({
  open,
  onOpenChange,
  roll,
  archives,
  fallbackCover,
  uploading,
  onCoverChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roll: RollSettings;
  archives: ArchiveOption[];
  fallbackCover: string | null;
  uploading: boolean;
  onCoverChange: (url: string | null) => void;
  onSaved: (roll: RollSettings, pinned: boolean) => void;
}) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();
  const coverInputRef = React.useRef<HTMLInputElement>(null);
  const formId = React.useId();

  const [draft, setDraft] = React.useState<RollSettings>(roll);
  const [saving, setSaving] = React.useState(false);
  const [coverBusy, setCoverBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const busy = saving || coverBusy;

  const set = <K extends keyof RollSettings>(key: K, value: RollSettings[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  // An archive can temporarily hide a listed roll. Keep that separate from
  // the photographer's own preference for this roll.
  const lockingArchive = archives.find(
    (archive) => draft.archiveIds.includes(archive.id) && !archive.showOnProfile
  );

  const requestClose = () => {
    if (busy) return;
    const dirty = (Object.keys(draft) as (keyof RollSettings)[]).some((key) => {
      if (key === "archiveIds") {
        return draft.archiveIds.length !== roll.archiveIds.length ||
          draft.archiveIds.some((id) => !roll.archiveIds.includes(id));
      }
      return key !== "coverImage" && draft[key] !== roll[key];
    });
    if (!dirty) return onOpenChange(false);
    confirm({
      title: "Discard changes?",
      consequence: "Unsaved roll details will be lost. Cover changes are saved separately.",
      confirmLabel: "Discard changes",
      cancelLabel: "Keep editing",
      onConfirm: () => onOpenChange(false),
    });
  };

  const save = async () => {
    if (busy) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/rolls/${roll.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          description: draft.description,
          dateDeveloped: draft.dateDeveloped || null,
          showOnProfile: draft.showOnProfile,
          filmStock: draft.filmStock,
          camera: draft.camera,
          lens: draft.lens,
          iso: draft.iso,
          lab: draft.lab,
          archiveIds: draft.archiveIds,
          previousArchiveIds: roll.archiveIds,
          previousShowOnProfile: roll.showOnProfile,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't save those changes.");
      }

      const updated: Omit<RollSettings, "archiveIds"> & {
        pinOrder: number | null;
        archives: ArchiveOption[];
      } = await res.json();
      onSaved({
        id: updated.id,
        title: updated.title,
        description: updated.description,
        dateDeveloped: updated.dateDeveloped?.slice(0, 10) ?? null,
        coverImage: updated.coverImage,
        showOnProfile: updated.showOnProfile,
        filmStock: updated.filmStock,
        camera: updated.camera,
        lens: updated.lens,
        iso: updated.iso,
        lab: updated.lab,
        archiveIds: updated.archives.map((archive) => archive.id),
      }, updated.pinOrder !== null);
      toast.success("Roll updated");
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Couldn't save those changes.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const uploadCover = async (file: File) => {
    if (busy) return;
    const validationError = validateUploadFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setCoverBusy(true);
    const body = new FormData();
    body.append("file", file);

    try {
      const res = await fetch(`/api/rolls/${roll.id}/cover`, {
        method: "POST",
        body,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't upload that cover.");
      }
      const data = await res.json();
      onCoverChange(data.roll.coverImage);
      toast.success("Cover updated");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't upload that cover."
      );
    } finally {
      setCoverBusy(false);
    }
  };

  const removeCover = () => {
    confirm({
      title: "Remove custom cover?",
      consequence:
        "The roll goes back to using its first frame as the cover. The frame itself is not affected.",
      confirmLabel: "Remove cover",
      tone: "default",
      onConfirm: async () => {
        setCoverBusy(true);
        try {
          const res = await fetch(`/api/rolls/${roll.id}/cover`, {
            method: "DELETE",
          });
          if (!res.ok) throw new Error();
          onCoverChange(null);
          toast.success("Cover removed");
          router.refresh();
        } catch {
          toast.error("Couldn't remove the cover");
        } finally {
          setCoverBusy(false);
        }
      },
    });
  };

  const deleteRoll = () => {
    confirm({
      title: `Delete “${roll.title}”?`,
      consequence:
        "Every frame in this roll is permanently deleted, along with its image files. This can't be undone.",
      confirmLabel: "Delete roll",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/rolls/${roll.id}`, { method: "DELETE" });
          if (!res.ok) throw new Error();
          toast.success("Roll deleted");
          onOpenChange(false);
          router.replace("/vault/rolls");
          router.refresh();
        } catch {
          toast.error("Couldn't delete that roll");
        }
      },
    });
  };

  const coverPreview = roll.coverImage || fallbackCover;

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => { if (!next) requestClose(); }}
        title="Roll details"
        size="lg"
        className="[overflow-wrap:anywhere]"
        footer={
          <>
            <Button
              variant="danger"
              size="sm"
              disabled={busy || uploading}
              onClick={deleteRoll}
              className="sm:mr-auto"
            >
              {uploading ? "Uploading frames…" : "Delete roll"}
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={requestClose}
            >
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={saving} disabled={coverBusy}>
              Save changes
            </Button>
          </>
        }
      >
        <form
          id={formId}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset className="min-w-0 space-y-6" disabled={saving}>
            {/* Cover */}
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                disabled={busy}
                aria-label="Change cover image"
                className="group relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-inset ring-1 ring-line transition-shadow hover:ring-accent-line"
              >
                {coverPreview ? (
                  <Image
                    src={coverPreview}
                    alt=""
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center">
                    <Camera className="h-4 w-4 text-text-faint" />
                  </span>
                )}
                <span className={cn(
                  "absolute inset-0 flex items-center justify-center bg-black/50 transition-opacity",
                  !coverBusy && "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                )}>
                  {coverBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <UploadCloud className="h-4 w-4 text-white" />
                  )}
                </span>
              </button>

              <input
                ref={coverInputRef}
                type="file"
                accept={Array.from(ALLOWED_IMAGE_MIME_TYPES).join(",")}
                disabled={busy}
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadCover(file);
                  event.target.value = "";
                }}
              />

              <div className="min-w-0">
                <button
                  type="button"
                  className="text-left text-sm font-medium text-text underline underline-offset-4"
                  onClick={() => coverInputRef.current?.click()}
                  disabled={busy}
                >
                  {coverBusy ? "Updating cover…" : "Change cover"}
                </button>
                <p className="mt-1 text-xs text-text-faint">
                  {roll.coverImage
                    ? "Using a custom cover."
                    : "Using the first frame."} Cover changes save immediately.
                </p>
                {roll.coverImage && (
                  <button
                    type="button"
                    onClick={removeCover}
                    disabled={busy}
                    className="mt-1 text-xs text-critical underline underline-offset-2 disabled:opacity-50"
                  >
                    Remove custom cover
                  </button>
                )}
              </div>
            </div>

            <Field label="Title">
              {(props) => (
                <Input
                  {...props}
                  required
                  pattern={".*\\S.*"}
                  title="Enter a title with at least one non-space character."
                  value={draft.title}
                  onChange={(e) => set("title", e.target.value)}
                  maxLength={120}
                />
              )}
            </Field>

            <Field label="Description">
              {(props) => (
                <Textarea
                  {...props}
                  rows={2}
                  value={draft.description ?? ""}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Shot over ten days walking Gion at golden hour."
                  maxLength={600}
                />
              )}
            </Field>

            {/* Film metadata — the vocabulary this audience thinks in, which
                previously had nowhere to live but the description. */}
            <fieldset className="min-w-0 space-y-4 rounded-lg border border-line p-4">
              <legend className="label-mono px-1">Film details</legend>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Film stock">
                  {(props) => (
                    <Input
                      {...props}
                      value={draft.filmStock ?? ""}
                      onChange={(e) => set("filmStock", e.target.value)}
                      placeholder="Kodak Portra 400"
                      maxLength={80}
                    />
                  )}
                </Field>

                <Field label="Box speed">
                  {(props) => (
                    <Input
                      {...props}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={100000}
                      value={draft.iso ?? ""}
                      onChange={(e) =>
                        set(
                          "iso",
                          e.target.value ? e.target.valueAsNumber : null
                        )
                      }
                      placeholder="400"
                    />
                  )}
                </Field>

                <Field label="Camera">
                  {(props) => (
                    <Input
                      {...props}
                      value={draft.camera ?? ""}
                      onChange={(e) => set("camera", e.target.value)}
                      placeholder="Canon AE-1"
                      maxLength={80}
                    />
                  )}
                </Field>

                <Field label="Lens">
                  {(props) => (
                    <Input
                      {...props}
                      value={draft.lens ?? ""}
                      onChange={(e) => set("lens", e.target.value)}
                      placeholder="50mm f/1.4"
                      maxLength={80}
                    />
                  )}
                </Field>

                <Field label="Developed at">
                  {(props) => (
                    <Input
                      {...props}
                      value={draft.lab ?? ""}
                      onChange={(e) => set("lab", e.target.value)}
                      placeholder="Home / lab name"
                      maxLength={80}
                    />
                  )}
                </Field>

                <Field label="Date developed">
                  {(props) => (
                    <Input
                      {...props}
                      type="date"
                      min="0001-01-01"
                      max="9999-12-31"
                      className="min-w-0"
                      value={draft.dateDeveloped ?? ""}
                      onChange={(e) => set("dateDeveloped", e.target.value || null)}
                    />
                  )}
                </Field>
              </div>
            </fieldset>

            {/* Archives */}
            <div className="space-y-2">
              <Label>Archives</Label>
              {archives.length === 0 ? (
                <p className="text-sm text-text-faint">
                  No archives yet. Create one to group rolls together.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {archives.map((archive) => {
                    const active = draft.archiveIds.includes(archive.id);
                    return (
                      <button
                        key={archive.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          set(
                            "archiveIds",
                            active
                              ? draft.archiveIds.filter((id) => id !== archive.id)
                              : [...draft.archiveIds, archive.id]
                          )
                        }
                        className={cn(
                          "min-w-0 rounded-full border px-3 py-1.5 text-xs transition-colors",
                          active
                            ? "border-accent-line bg-accent-soft text-accent"
                            : "border-line text-text-muted hover:border-line-strong hover:text-text"
                        )}
                      >
                        {archive.title}
                        {!archive.showOnProfile && " · unlisted"}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <SwitchField
              checked={draft.showOnProfile}
              onCheckedChange={(checked) => set("showOnProfile", checked)}
              disabled={saving}
              label={lockingArchive ? "Show in unlisted archives" : "Show on public profile"}
              description={
                !draft.showOnProfile
                  ? "Hidden from your profile and archives. Anyone with the roll link can still view it."
                  : lockingArchive
                    ? `“${lockingArchive.title}” is unlisted. This roll stays off your profile and public archives until all its archives are public. Direct links still work.`
                    : "Visible on your profile and in its archives. Anyone with the roll link can view it."
              }
            />
            {error && <p role="alert" className="text-sm text-critical">{error}</p>}
          </fieldset>
        </form>
      </Dialog>

      {confirmDialog}
    </>
  );
}
