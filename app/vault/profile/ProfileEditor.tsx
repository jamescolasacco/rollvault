"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Cropper from "react-easy-crop";
import { ExternalLink, Sparkles, UploadCloud, User } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Label, Textarea } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { ShareButton } from "@/components/ShareButton";
import { Badge } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/Reveal";
import { toast } from "@/components/ui/Toast";
import { getCroppedImg } from "@/lib/cropImage";
import { parseProfileLinks, type ProfileLink } from "@/lib/profileLinks";
import { isProfileRollOrder, PROFILE_ROLL_ORDERS, type ProfileRollOrder } from "@/lib/profileRollOrder";
import AccountSecurityCard from "./AccountSecurityCard";
import PinnedRollsManager, { type PinnableRoll } from "./PinnedRollsManager";
import ProfileLinkFields, { type LinkMode } from "./ProfileLinkFields";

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
    links: ProfileLink[];
    profileRollOrder: ProfileRollOrder;
    avatar: string | null;
    tier: string;
    photoCount: number;
  };
  rolls: PinnableRoll[];
}) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const previewRef = React.useRef<React.RefObject<HTMLImageElement> | null>(null);

  const [bio, setBio] = React.useState(user.bio ?? "");
  const [rollOrder, setRollOrder] = React.useState(user.profileRollOrder);
  const [savedRollOrder, setSavedRollOrder] = React.useState(user.profileRollOrder);
  const [links, setLinks] = React.useState(user.links);
  const [savedLinks, setSavedLinks] = React.useState(user.links);
  const [linkMode, setLinkMode] = React.useState<LinkMode>(null);
  const [linkError, setLinkError] = React.useState("");
  const linkInput = React.useRef<HTMLInputElement>(null);
  const [avatar, setAvatar] = React.useState(user.avatar);
  const [savingProfile, setSavingProfile] = React.useState(false);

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

  React.useEffect(() => {
    if (imageSrc) return () => URL.revokeObjectURL(imageSrc);
  }, [imageSrc]);

  const isFree = user.tier === "FREE";
  const usage = Math.min(user.photoCount / FREE_TIER_LIMIT, 1);
  const remaining = FREE_TIER_LIMIT - user.photoCount;
  const [savedBio, setSavedBio] = React.useState(user.bio ?? "");
  const bioDirty = bio !== savedBio;
  const isAdmin = user.tier === "ADMIN";
  // Keep a single draft separate so cancel can restore a link and the
  // sortable list only ever contains validated, distinct destinations.
  const draftLinks = [...links];
  if (linkMode && linkMode !== "reorder" && (linkMode.index < links.length || linkMode.link.value.trim())) {
    draftLinks[linkMode.index] = linkMode.link;
  }
  const linksDirty = draftLinks.length !== savedLinks.length || draftLinks.some((link, i) =>
    link.platform !== savedLinks[i].platform || link.value !== savedLinks[i].value
  );
  const orderDirty = rollOrder !== savedRollOrder;
  const profileDirty = bioDirty || linksDirty || orderDirty;

  function changeMode(mode: LinkMode) {
    setLinkError("");
    setLinkMode(mode);
  }

  function validateLinks() {
    const parsed = parseProfileLinks(draftLinks, isAdmin);
    if ("error" in parsed) {
      setLinkError(parsed.error);
      linkInput.current?.focus();
      return null;
    }
    return parsed.links;
  }

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingProfile || !profileDirty) return;
    const parsed = validateLinks();
    if (!parsed) return;
    setSavingProfile(true);
    try {
      const res = await fetch("/api/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: bioDirty ? bio : undefined,
          links: linksDirty ? parsed : undefined,
          profileRollOrder: orderDirty ? rollOrder : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Couldn't save your profile");
        return;
      }
      if (linksDirty) {
        setLinks(data.user.links);
        setSavedLinks(data.user.links);
      }
      changeMode(null);
      setSavedBio(bio);
      setSavedRollOrder(rollOrder);
      toast.success("Profile saved");
      router.refresh();
    } catch {
      toast.error("Couldn't save your profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const removeAvatar = () => {
    confirm({
      title: "Remove your avatar?",
      consequence: "Your profile will show the default icon until you upload a new photo.",
      confirmLabel: "Remove avatar",
      onConfirm: async () => {
        try {
          const res = await fetch("/api/user", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ avatar: null }),
          });
          if (!res.ok) throw new Error();
          setAvatar(null);
          toast.success("Avatar removed");
          router.refresh();
        } catch {
          toast.error("Couldn't remove your avatar");
        }
      },
    });
  };

  const uploadAvatar = async () => {
    const image = previewRef.current?.current;
    if (!image || !croppedArea || uploading) return;

    setUploading(true);
    try {
      const blob = await getCroppedImg(image, croppedArea);

      const body = new FormData();
      body.append("file", blob, "avatar.png");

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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Profile</h1>
          <ShareButton url={`/u/${user.username}`} label="Share profile" />
        </div>
      </Reveal>

      <Reveal delay={0.04}>
        <div className="space-y-6 rounded-xl border border-line bg-surface-raised p-4 sm:p-6">
          <div className="flex items-center gap-4 sm:gap-5">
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
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                event.target.value = "";
                if (!file.size || !file.type.startsWith("image/")) {
                  toast.error("Choose an image file.");
                  return;
                }
                setCroppedArea(null);
                setCrop({ x: 0, y: 0 });
                setZoom(1);
                setImageSrc(URL.createObjectURL(file));
              }}
            />

            <div className="min-w-0">
              <p className="font-semibold tracking-tight [overflow-wrap:anywhere]">@{user.username}</p>
              <Link
                href={`/u/${user.username}`}
                target="_blank"
                className="mt-1 inline-flex items-center gap-1.5 text-sm text-text-muted underline underline-offset-4 transition-colors hover:text-text"
              >
                View public page
                <ExternalLink className="h-3 w-3" />
              </Link>
              <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-text-muted">
                <button type="button" className="py-1.5 hover:text-text" onClick={() => fileInputRef.current?.click()}>
                  {avatar ? "Change photo" : "Add photo"}
                </button>
                {avatar && (
                  <button type="button" className="py-1.5 hover:text-critical" aria-label="Remove avatar" onClick={removeAvatar}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={saveProfile} className="space-y-4 [&_:is(input,textarea,button)]:scroll-mb-16">
            <Field
              label="Bio"
              hint={`${bio.length}/${BIO_LIMIT} characters`}
            >
              {(props) => (
                <Textarea
                  {...props}
                  rows={3}
                  value={bio}
                  disabled={savingProfile}
                  maxLength={BIO_LIMIT}
                  onChange={(e) => setBio(e.target.value)}
                />
              )}
            </Field>

            <ProfileLinkFields
              links={links}
              isAdmin={isAdmin}
              disabled={savingProfile}
              error={linkError}
              inputRef={linkInput}
              mode={linkMode}
              onMode={changeMode}
              onChange={setLinks}
              onDone={() => {
                const next = validateLinks();
                if (next) {
                  setLinks(next);
                  changeMode(null);
                }
              }}
            />

            <fieldset disabled={savingProfile} className="min-w-0 space-y-1.5">
              <legend className="label-mono text-text-subtle">Roll order</legend>
              <Select
                ariaLabel="Roll order"
                value={rollOrder}
                options={[...PROFILE_ROLL_ORDERS]}
                onValueChange={(value) => {
                  if (isProfileRollOrder(value)) setRollOrder(value);
                }}
                className="h-auto min-h-10 w-full py-2 text-left disabled:opacity-50 sm:w-64"
              />
              <p className="text-xs text-text-faint">
                Roll date uses the export date for digital and the development date for film. Pinned rolls stay first.
                {rollOrder !== "created" && " Undated rolls come last."}
              </p>
            </fieldset>

            {(profileDirty || savingProfile) && (
              <Button
                type="submit"
                variant="primary"
                loading={savingProfile}
                className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 ml-auto flex h-11 w-fit shadow-elev-3 sm:bottom-4 sm:h-10"
              >
                Save profile
              </Button>
            )}
          </form>
        </div>
      </Reveal>

      <Reveal delay={0.06}>
        <PinnedRollsManager initialRolls={rolls} />
      </Reveal>

      <section id="account" aria-label="Account and security">
        <Reveal delay={0.08}>
          <AccountSecurityCard
            user={{
              email: user.email,
              emailVerified: user.emailVerified,
              totpEnabled: user.totpEnabled,
            }}
          />
        </Reveal>
      </section>

      {/* Capacity. The Pro plan is real but not open yet, so this states that
          plainly instead of offering a button that does nothing. */}
      <Reveal delay={0.1}>
        <div className="space-y-4 rounded-xl border border-line bg-surface-raised p-4 sm:p-6">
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
                {user.photoCount.toLocaleString("en-US")}
                {isFree && ` / ${FREE_TIER_LIMIT.toLocaleString("en-US")}`}
              </span>
            </div>

            {isFree && (
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-inset" aria-hidden>
                <div
                  className={`h-full rounded-full transition-[width] duration-(--dur-slower) ${
                    usage > 0.9 ? "bg-critical" : "bg-accent"
                  }`}
                  style={{ width: `${usage * 100}%` }}
                />
              </div>
            )}

            <p className="text-xs text-text-faint">
              {isFree
                ? remaining <= 0
                  ? "Your vault is full. Delete some frames to make room."
                  : `${remaining.toLocaleString("en-US")} ${remaining === 1 ? "frame" : "frames"} remaining on the free plan.`
                : "Unlimited storage."}
            </p>
          </div>
        </div>
      </Reveal>

      <Link href="/privacy" className="inline-flex min-h-11 items-center text-sm text-text-muted underline underline-offset-4 hover:text-text">
        Privacy policy
      </Link>

      <Dialog
        open={Boolean(imageSrc)}
        onOpenChange={(next) => !uploading && !next && setImageSrc(null)}
        title="Position your avatar"
        description="Drag to reposition, and zoom to fill the circle."
        editor={{
          dirty: true,
          saving: uploading,
          onSave: uploadAvatar,
          label: "Save avatar",
          disabled: !croppedArea,
          discardMessage: "Your new photo and crop won’t be applied.",
        }}
      >
        <div className="space-y-4">
          <div className="relative h-72 overflow-hidden rounded-lg bg-black">
            {imageSrc && (
              <Cropper
                image={imageSrc}
                setImageRef={(ref) => { previewRef.current = ref; }}
                mediaProps={{
                  onError: () => {
                    setImageSrc(null);
                    toast.error("Couldn't open that photo. Try a JPEG, PNG or WebP.");
                  },
                }}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onCropAreaChange={(_area, pixels) => setCroppedArea(pixels)}
                onZoomChange={setZoom}
              />
            )}
          </div>

          <div>
            <Label htmlFor="avatar-zoom">Zoom</Label>
            <input
              id="avatar-zoom"
              type="range"
              disabled={uploading}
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
      {confirmDialog}
    </div>
  );
}
