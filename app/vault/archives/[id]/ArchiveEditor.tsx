"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FolderHeart, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { SwitchField } from "@/components/ui/Switch";
import { Badge } from "@/components/ui/primitives";
import { toast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { ShareButton } from "@/components/ShareButton";

export interface ArchiveDetails {
  id: string;
  title: string;
  description: string | null;
  showOnProfile: boolean;
}

export function ArchiveEditor({
  initialArchive,
  publicPath,
  rollCount,
  frameCount,
}: {
  initialArchive: ArchiveDetails;
  publicPath: string;
  rollCount: number;
  frameCount: number;
}) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();

  const [archive, setArchive] = React.useState(initialArchive);
  const [draft, setDraft] = React.useState(initialArchive);
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setDraft(archive);
      setError(null);
    }
  }, [open, archive]);

  const save = async () => {
    if (!draft.title.trim()) {
      setError("An archive needs a name.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/archives/${archive.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't save those changes.");
      }
      setArchive(draft);
      setOpen(false);
      toast.success("Archive updated");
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

  const deleteArchive = () => {
    confirm({
      title: `Delete “${archive.title}”?`,
      // Worth stating plainly: this is the one destructive action here that
      // does NOT destroy photographs.
      consequence:
        "The archive is removed, but every roll inside it stays in your vault. Only the grouping is deleted.",
      confirmLabel: "Delete archive",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/archives/${archive.id}`, {
            method: "DELETE",
          });
          if (!res.ok) throw new Error();
          toast.success("Archive deleted", {
            description: "The rolls it contained are untouched.",
          });
          router.push("/vault/archives");
          router.refresh();
        } catch {
          toast.error("Couldn't delete that archive");
        }
      },
    });
  };

  return (
    <>
      <div className="space-y-5 border-b border-line pb-6">
        <Link
          href="/vault/archives"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-text-faint transition-colors hover:text-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All archives
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <FolderHeart className="h-5 w-5 shrink-0 text-accent" />
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {archive.title}
              </h1>
              {!archive.showOnProfile && <Badge>Unlisted</Badge>}
            </div>

            {archive.description && (
              <p className="mt-2 max-w-2xl text-pretty text-sm text-text-muted">
                {archive.description}
              </p>
            )}

            <p className="label-mono mt-3">
              {rollCount} {rollCount === 1 ? "roll" : "rolls"}
              {frameCount > 0 && ` · ${frameCount} frames`}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <ShareButton url={publicPath} iconOnly label="Share archive" />
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
              <Settings2 className="h-3.5 w-3.5" />
              Details
            </Button>
          </div>
        </div>
      </div>

      <Dialog
        open={open}
        onOpenChange={(next) => !saving && setOpen(next)}
        title="Archive details"
        footer={
          <>
            <Button
              variant="danger"
              size="sm"
              disabled={saving}
              onClick={deleteArchive}
              className="sm:mr-auto"
            >
              Delete archive
            </Button>
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={save}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Field label="Name" error={error}>
            {(props) => (
              <Input
                {...props}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                maxLength={80}
              />
            )}
          </Field>

          <Field label="Description">
            {(props) => (
              <Textarea
                {...props}
                rows={3}
                value={draft.description ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
                maxLength={300}
              />
            )}
          </Field>

          <SwitchField
            checked={draft.showOnProfile}
            onCheckedChange={(checked) =>
              setDraft({ ...draft, showOnProfile: checked })
            }
            label="Show on public profile"
            description="When off, the archive is unlisted but still reachable by direct link. Rolls inside it become unlisted too."
          />
        </div>
      </Dialog>

      {confirmDialog}
    </>
  );
}
