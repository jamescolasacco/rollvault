"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { SwitchField } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";

export function CreateArchiveButton({
  variant = "secondary",
}: {
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const formId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [showOnProfile, setShowOnProfile] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const reset = () => {
    setTitle("");
    setDescription("");
    setShowOnProfile(true);
    setError(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!title.trim()) {
      setError("Give the archive a name.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/archives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), description, showOnProfile }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't create the archive.");
      }

      const created = await res.json();
      toast.success("Archive created", { description: title.trim() });
      setOpen(false);
      reset();
      router.refresh();
      if (created?.archive?.id) {
        router.push(`/vault/archives/${created.archive.id}`);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Couldn't create the archive.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        New archive
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (busy) return;
          setOpen(next);
          if (!next) reset();
        }}
        title="New archive"
        description="Archives group rolls into a collection with its own shareable page."
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                reset();
              }}
            >
              Cancel
            </Button>
            <Button variant="primary" loading={busy} form={formId} type="submit">
              Create archive
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit} className="space-y-4">
          <Field label="Name" error={error}>
            {(props) => (
              <Input
                {...props}
                data-initial-focus
                disabled={busy}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                placeholder="Travel 2026"
                maxLength={80}
              />
            )}
          </Field>

          <Field label="Description" hint="Optional.">
            {(props) => (
              <Textarea
                {...props}
                rows={3}
                disabled={busy}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Everything shot away from home this year."
                maxLength={300}
              />
            )}
          </Field>

          <SwitchField
            checked={showOnProfile}
            onCheckedChange={setShowOnProfile}
            disabled={busy}
            label="Show on public profile"
            description="Turn this off to hide the archive and its rolls from your profile. Direct links still work."
          />
        </form>
      </Dialog>
    </>
  );
}
