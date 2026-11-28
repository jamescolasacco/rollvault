"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Cropper from "react-easy-crop";
import { ExternalLink, Sparkles, UploadCloud, User } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Label, Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/Reveal";
import { toast } from "@/components/ui/Toast";
import { getCroppedImg } from "@/lib/cropImage";
import AccountSecurityCard from "./AccountSecurityCard";
import PinnedRollsManager, { type PinnableRoll } from "./PinnedRollsManager";

const FREE_TIER_LIMIT = 1000;
const BIO_LIMIT = 280;

export default function ProfileEditor({
  user,
  rolls,
}: {
  user: {
    username: string;
    email: string;
    emailVerified: boolean;
    totpEnabled: boolean;
    bio: string | null;
    avatar: string | null;
    tier: string;
    photoCount: number;
  };
  rolls: PinnableRoll[];
}) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [bio, setBio] = React.useState(user.bio ?? "");
  const [avatar, setAvatar] = React.useState(user.avatar);
  const [savingBio, setSavingBio] = React.useState(false);

  const [imageSrc, setImageSrc] = React.useState<string | null>(null);
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [croppedArea, setCroppedArea] = React.useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [uploading, setUploading] = React.useState(false);

  const isFree = user.tier === "FREE";
  const usage = Math.min(user.photoCount / FREE_TIER_LIMIT, 1);
  const [savedBio, setSavedBio] = React.useState(user.bio ?? "");
  const bioDirty = bio !== savedBio;

  const saveBio = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingBio(true);
    try {
      const res = await fetch("/api/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio }),
      });
      if (!res.ok) throw new Error();
      setSavedBio(bio);
      toast.success("Profile saved");
      router.refresh();
    } catch {
      toast.error("Couldn't save your profile");
    } finally {
      setSavingBio(false);
    }
  };

  const uploadAvatar = async () => {
    if (!imageSrc || !croppedArea) return;

    setUploading(true);
    try {
      const blob = await getCroppedImg(imageSrc, croppedArea);
      if (!blob) throw new Error("Couldn't read that crop.");

      const body = new FormData();
      body.append("file", blob, "avatar.jpg");

      const res = await fetch("/api/user/avatar", { method: "POST", body });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't upload that avatar.");
      }

      const data = await res.json();
      setAvatar(data.user.avatar);
      setImageSrc(null);
      toast.success("Avatar updated");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't upload that avatar."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Reveal>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Profile
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          How you appear on your public vault.
        </p>
      </Reveal>

      <Reveal delay={0.04}>
        <div className="space-y-6 rounded-xl border border-line bg-surface-raised p-6">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change avatar"
              className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-surface-inset ring-1 ring-line transition-shadow hover:ring-accent-line"
            >
              {avatar ? (
                <Image
                  src={avatar}
                  alt=""
                  fill
                  sizes="80px"
                  unoptimized={avatar.startsWith("data:")}
                  className="object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center">
                  <User className="h-7 w-7 text-text-faint" />
                </span>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                <UploadCloud className="h-5 w-5 text-white" />
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.addEventListener("load", () =>
                  setImageSrc(reader.result?.toString() ?? null)
                );
                reader.readAsDataURL(file);
                event.target.value = "";
              }}
            />

            <div className="min-w-0">
              <p className="font-semibold tracking-tight">@{user.username}</p>
              <Link
                href={`/u/${user.username}`}
                target="_blank"
                className="mt-1 inline-flex items-center gap-1.5 text-sm text-accent transition-colors hover:text-accent-hover"
              >
                View public page
                <ExternalLink className="h-3 w-3" />
              </Link>
              <p className="mt-1 text-xs text-text-faint">
                Click the avatar to change it.
              </p>
            </div>
          </div>

          <form onSubmit={saveBio} className="space-y-4">
            <Field
              label="Bio"
              hint={`${bio.length}/${BIO_LIMIT} characters`}
            >
              {(props) => (
                <Textarea
                  {...props}
                  rows={3}
                  value={bio}
                  maxLength={BIO_LIMIT}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Analog photographer based in…"
                />
              )}
            </Field>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingBio}
              disabled={!bioDirty}
            >
              {bioDirty ? "Save profile" : "Saved"}
            </Button>
          </form>
        </div>
      </Reveal>

      <Reveal delay={0.06}>
        <AccountSecurityCard
          user={{
            email: user.email,
            emailVerified: user.emailVerified,
            totpEnabled: user.totpEnabled,
          }}
        />
      </Reveal>

      {/* Capacity. The Pro plan is real but not open yet, so this states that
          plainly instead of offering a button that does nothing. */}
      <Reveal delay={0.08}>
        <div className="space-y-4 rounded-xl border border-line bg-surface-raised p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="font-semibold tracking-tight">Vault capacity</h2>
              <Badge tone={isFree ? "neutral" : "caution"}>
                {user.tier} plan
              </Badge>
            </div>

            {isFree && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-text-faint">
                <Sparkles className="h-3 w-3" />
                Pro — coming soon
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Frames stored</span>
              <span className="font-mono tabular-nums text-text">
                {user.photoCount.toLocaleString()}
                {isFree && ` / ${FREE_TIER_LIMIT.toLocaleString()}`}
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-surface-inset">
              <div
                className={`h-full rounded-full transition-[width] duration-[--dur-slower] ${
                  usage > 0.9 ? "bg-critical" : "bg-accent"
                }`}
                style={{ width: isFree ? `${usage * 100}%` : "100%" }}
              />
            </div>

            <p className="text-xs text-text-faint">
              {isFree
                ? user.photoCount >= FREE_TIER_LIMIT
                  ? "Your vault is full. Delete some frames to make room."
                  : `${(FREE_TIER_LIMIT - user.photoCount).toLocaleString()} frames remaining on the free plan.`
                : "Unlimited storage."}
            </p>
          </div>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <PinnedRollsManager initialRolls={rolls} />
      </Reveal>

      <Dialog
        open={Boolean(imageSrc)}
        onOpenChange={(next) => !uploading && !next && setImageSrc(null)}
        title="Position your avatar"
        description="Drag to reposition, and zoom to fill the circle."
        footer={
          <>
            <Button
              variant="secondary"
              disabled={uploading}
              onClick={() => setImageSrc(null)}
            >
              Cancel
            </Button>
            <Button variant="primary" loading={uploading} onClick={uploadAvatar}>
              Save avatar
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="relative h-72 overflow-hidden rounded-lg bg-black">
            {imageSrc && (
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onCropComplete={(_area, pixels) => setCroppedArea(pixels)}
                onZoomChange={setZoom}
              />
            )}
          </div>

          <div>
            <Label htmlFor="avatar-zoom">Zoom</Label>
            <input
              id="avatar-zoom"
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="mt-2 h-1 w-full cursor-pointer appearance-none rounded-full bg-surface-active accent-accent"
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
