import { useRef, type RefObject } from "react";
import dynamic from "next/dynamic";
import { ArrowUpDown, ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import {
  detectSocialPlatform, MAX_PROFILE_LINKS, PROFILE_PLATFORMS, profileLinkItems, type ProfileLink,
} from "@/lib/profileLinks";

const ProfileLinkOrder = dynamic(() => import("./ProfileLinkOrder"), {
  loading: () => <p role="status" className="text-xs text-text-muted">Loading controls…</p>,
});

export type LinkMode = null | "reorder" | { index: number; link: ProfileLink };

export default function ProfileLinkFields({
  links, isAdmin, disabled, error, mode, inputRef, onMode, onChange, onDone,
}: {
  links: ProfileLink[];
  isAdmin: boolean;
  disabled: boolean;
  error: string;
  mode: LinkMode;
  inputRef: RefObject<HTMLInputElement | null>;
  onMode: (mode: LinkMode) => void;
  onChange: (links: ProfileLink[]) => void;
  onDone: () => void;
}) {
  const platforms = PROFILE_PLATFORMS.filter(({ id }) => id !== "website" || isAdmin);
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const edit = mode === "reorder" ? null : mode;
  const platform = platforms.find(({ id }) => id === edit?.link.platform);

  function add() {
    const unused = platforms.find(({ id }) => !links.some((link) => link.platform === id));
    onMode({ index: links.length, link: { platform: (unused ?? platforms[0]).id, value: "" } });
  }

  function update(change: Partial<ProfileLink>) {
    if (edit) onMode({ ...edit, link: { ...edit.link, ...change } });
  }

  function close(cancel = false) {
    if (cancel) onMode(null);
    else onDone();
    requestAnimationFrame(() => {
      const group = fieldset.current;
      // A validation error keeps the editor open with focus on its input.
      if (!group || group.querySelector("input")) return;
      const target = edit ? `[data-link-index="${edit.index}"]` : "[data-reorder]";
      (group.querySelector<HTMLButtonElement>(target) ?? group.querySelector<HTMLButtonElement>("[data-add]"))?.focus();
    });
  }

  return (
    <fieldset ref={fieldset} disabled={disabled} className="min-w-0 space-y-2">
      <legend className="sr-only">Profile links</legend>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="label-mono" aria-hidden><span className="hidden min-[420px]:inline">Profile </span>Links</span>
        <div className="flex items-center gap-1">
          {mode === null ? (
            <>
              {links.length > 1 && (
                <Button type="button" size="sm" variant="ghost" className="px-2" data-reorder onClick={() => onMode("reorder")}>
                  <ArrowUpDown className="size-3.5" aria-hidden /> Reorder
                </Button>
              )}
              {links.length < MAX_PROFILE_LINKS && (
                <Button type="button" size="sm" className="px-2" data-add onClick={add}>
                  <Plus className="size-3.5" aria-hidden /> Add link
                </Button>
              )}
            </>
          ) : (
            <>
              {edit && <Button type="button" size="sm" variant="ghost" onClick={() => close(true)}>Cancel</Button>}
              <Button type="button" size="sm" onClick={() => close()}>Done</Button>
            </>
          )}
        </div>
      </div>
      {mode === null && links.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {profileLinkItems(links).map(({ href, label, description }, index) => (
            <button
              type="button"
              key={href}
              data-link-index={index}
              title={href}
              aria-label={`Edit ${description}`}
              onClick={() => onMode({ index, link: links[index] })}
              className="group inline-flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-inset px-2.5 text-xs text-text-muted transition-colors hover:border-line-strong hover:text-text"
            >
              <span className="truncate">{label}</span>
              <Pencil aria-hidden className="size-3 shrink-0 text-text-faint group-hover:text-text" />
            </button>
          ))}
        </div>
      )}
      {mode === "reorder" && <ProfileLinkOrder links={links} disabled={disabled} onChange={onChange} />}
      {edit && (
        <div className="space-y-2" onKeyDown={(event) => {
          if (event.key === "Escape" && event.target === inputRef.current) {
            event.preventDefault();
            close(true);
          }
        }}>
          <div className="grid min-w-0 grid-cols-1 items-start gap-2 min-[460px]:grid-cols-[9rem_minmax(0,1fr)]">
            <div className="relative">
              <select
                aria-label="Platform"
                value={edit.link.platform}
                onChange={(event) => update({ platform: event.target.value })}
                className="h-10 w-full cursor-pointer appearance-none rounded-md border border-line bg-surface-inset pl-3 pr-8 text-base text-text hover:border-line-strong focus:border-accent-line sm:text-sm"
              >
                {platforms.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3 size-4 text-text-faint" />
            </div>
            <Field className="min-w-0" error={error}>
              {(props) => (
                <Input
                  {...props}
                  ref={inputRef}
                  autoFocus
                  aria-label={`${platform?.label} link`}
                  name="profileLink"
                  value={edit.link.value}
                  placeholder={platform?.placeholder}
                  inputMode={edit.link.platform === "website" ? "url" : "text"}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(event) => update({ value: event.target.value })}
                  onPaste={(event) => {
                    if (edit.link.value || edit.link.platform === "website") return;
                    const value = event.clipboardData.getData("text/plain").trim();
                    const detected = detectSocialPlatform(value);
                    if (detected) {
                      event.preventDefault();
                      update({ platform: detected, value });
                    }
                  }}
                />
              )}
            </Field>
          </div>
          {edit.index < links.length ? (
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 text-xs text-text-muted hover:text-critical"
              onClick={() => {
                onChange(links.filter((_, i) => i !== edit.index));
                close(true);
              }}
            >
              <Trash2 aria-hidden className="size-3.5" /> Remove link
            </button>
          ) : (
            <p className="text-xs leading-relaxed text-text-muted">
              Paste a profile URL or choose a platform and enter your handle.
              {isAdmin && " For other sites, choose Website."}
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}
