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
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roll: RollSettings;
  archives: ArchiveOption[];
  fallbackCover: string | null;
  onSaved: (roll: RollSettings) => void;
}) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();
  const coverInputRef = React.useRef<HTMLInputElement>(null);

  const [draft, setDraft] = React.useState<RollSettings>(roll);
  const [saving, setSaving] = React.useState(false);
  const [coverBusy, setCoverBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Re-sync whenever the dialog reopens, so a cancelled edit doesn't persist
  // as stale draft state.
  React.useEffect(() => {
    if (open) {
      setDraft(roll);
      setError(null);
    }
  }, [open, roll]);

  const set = <K extends keyof RollSettings>(key: K, value: RollSettings[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  // A roll inside an unlisted archive can't be public — surfacing why is
  // better than silently disabling the control.
  const lockingArchive = archives.find(
    (archive) => draft.archiveIds.includes(archive.id) && !archive.showOnProfile
  );
  const visibilityLocked = Boolean(lockingArchive);
  const effectiveVisibility = visibilityLocked ? false : draft.showOnProfile;

  const save = async () => {
    if (!draft.title.trim()) {
      setError("A roll needs a title.");
      return;
    }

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
          showOnProfile: effectiveVisibility,
          filmStock: draft.filmStock,
          camera: draft.camera,
          lens: draft.lens,
          iso: draft.iso,
          lab: draft.lab,
          archiveIds: draft.archiveIds,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't save those changes.");
      }

      onSaved({ ...draft, showOnProfile: effectiveVisibility });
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
      set("coverImage", data.roll.coverImage);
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
          set("coverImage", null);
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
          router.push("/vault/rolls");
          router.refresh();
        } catch {
          toast.error("Couldn't delete that roll");
        }
      },
    });
  };

  const coverPreview = draft.coverImage || fallbackCover;

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => !saving && onOpenChange(next)}
        title="Roll details"
        size="lg"
        footer={
          <>
            <Button
              variant="danger"
              size="sm"
              disabled={saving}
              onClick={deleteRoll}
              className="sm:mr-auto"
            >
              Delete roll
            </Button>
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={save}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          {/* Cover */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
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
              <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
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
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadCover(file);
                event.target.value = "";
              }}
            />

            <div className="min-w-0">
              <Label>Cover</Label>
              <p className="mt-1 text-xs text-text-faint">
                {draft.coverImage
                  ? "Using a custom cover."
                  : "Using the first frame."}
              </p>
              {draft.coverImage && (
                <button
                  type="button"
                  onClick={removeCover}
                  disabled={coverBusy}
                  className="mt-1 text-xs text-critical underline underline-offset-2 disabled:opacity-50"
                >
                  Remove custom cover
                </button>
              )}
            </div>
          </div>

          <Field label="Title" error={error}>
            {(props) => (
              <Input
                {...props}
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
          <fieldset className="space-y-4 rounded-lg border border-line p-4">
            <legend className="label-mono px-1">Film details</legend>

            <div className="grid gap-4 sm:grid-cols-2">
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
                        e.target.value ? Number.parseInt(e.target.value, 10) : null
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
                        "rounded-full border px-3 py-1.5 text-xs transition-colors",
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
            checked={effectiveVisibility}
            onCheckedChange={(checked) => set("showOnProfile", checked)}
            disabled={visibilityLocked}
            label="Show on public profile"
            description={
              visibilityLocked
                ? `Locked: this roll belongs to “${lockingArchive?.title}”, which is unlisted. It stays reachable by direct link.`
                : "When off, the roll is unlisted but still reachable by direct link."
            }
          />
        </div>
      </Dialog>

      {confirmDialog}
    </>
  );
}
