import { useRef } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { detectSocialPlatform, MAX_PROFILE_LINKS, PROFILE_PLATFORMS, type ProfileLink } from "@/lib/profileLinks";

export default function ProfileLinkFields({
  links, isAdmin, disabled, error, onChange,
}: {
  links: ProfileLink[];
  isAdmin: boolean;
  disabled: boolean;
  error: { error: string; index?: number } | null;
  onChange: (links: ProfileLink[]) => void;
}) {
  const platforms = PROFILE_PLATFORMS.filter(({ id }) => id !== "website" || isAdmin);
  const group = useRef<HTMLFieldSetElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  function focusRow(index: number) {
    requestAnimationFrame(() => {
      const input = group.current?.querySelectorAll("input")[index];
      (input ?? addButton.current)?.focus();
    });
  }

  function add() {
    const platform = platforms.find(({ id }) => !links.some((link) => link.platform === id)) ?? platforms[0];
    onChange([...links, { platform: platform.id, value: "" }]);
    focusRow(links.length);
  }

  return (
    <fieldset ref={group} disabled={disabled} className="min-w-0 space-y-3">
      <legend className="sr-only">Profile links</legend>
      <div className="flex items-center justify-between gap-2">
        <span className="label-mono" aria-hidden>Profile links</span>
        <Button ref={addButton} type="button" size="sm" onClick={add} disabled={links.length >= MAX_PROFILE_LINKS}>
          <Plus className="size-4" aria-hidden /> Add link
        </Button>
      </div>
      {links.length > 0 && (
        <p className="text-xs leading-relaxed text-text-muted">
          Paste a profile URL or choose a platform and enter your handle.{" "}
          {isAdmin && "For other sites, choose Website. "}
          Up to {MAX_PROFILE_LINKS} links appear under your public bio.
        </p>
      )}
      {links.map((link, index) => {
        const platform = platforms.find(({ id }) => id === link.platform);
        const update = (change: Partial<ProfileLink>) =>
          onChange(links.map((item, i) => i === index ? { ...item, ...change } : item));
        return (
          <div key={index} className="grid grid-cols-[1fr_auto] items-start gap-2 min-[460px]:grid-cols-[9rem_minmax(0,1fr)_auto]">
            <div className="relative">
              <select
                aria-label={`Platform ${index + 1}`}
                value={link.platform}
                onChange={(event) => update({ platform: event.target.value })}
                className="h-10 w-full cursor-pointer appearance-none rounded-md border border-line bg-surface-inset pl-3 pr-8 text-base text-text hover:border-line-strong focus:border-accent-line sm:text-sm"
              >
                {platforms.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3 size-4 text-text-faint" />
            </div>
            <Field className="col-span-2 min-w-0 min-[460px]:col-span-1" error={error?.index === index && error.error}>
              {(props) => (
                <Input
                  {...props}
                  aria-label={`${platform?.label} link ${index + 1}`}
                  name="profileLink"
                  value={link.value}
                  placeholder={platform?.placeholder}
                  inputMode={link.platform === "website" ? "url" : "text"}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(event) => update({ value: event.target.value })}
                  onPaste={(event) => {
                    if (link.value || link.platform === "website") return;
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
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="col-start-2 row-start-1 hover:text-critical min-[460px]:col-start-3"
              aria-label={`Remove link ${index + 1}`}
              onClick={() => {
                onChange(links.filter((_, i) => i !== index));
                focusRow(Math.min(index, links.length - 2));
              }}
            >
              <X aria-hidden className="size-4" />
            </Button>
          </div>
        );
      })}
      {error && error.index === undefined && <p role="alert" className="text-xs text-critical">{error.error}</p>}
    </fieldset>
  );
}
