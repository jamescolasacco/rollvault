"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { VaultNav } from "./VaultNav";
import { CommandPalette, type PaletteItem } from "./CommandPalette";

/** True when focus is somewhere that a bare letter key means "type a letter". */
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/**
 * Owns vault-wide keyboard shortcuts and palette state, so the layout itself
 * can stay a server component and keep fetching its data on the server.
 */
export function VaultChrome({
  username,
  avatar,
  items,
}: {
  username: string;
  avatar: string | null;
  items: PaletteItem[];
}) {
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      // Keep shortcuts out of other dialogs, confirmation prompts and select menus.
      if (!paletteOpen && document.querySelector('[role="dialog"],[role="alertdialog"],[role="listbox"],[role="menu"]')) return;
      const mod = event.metaKey || event.ctrlKey;

      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }

      // Bare-letter shortcuts must never fire while the user is writing a
      // caption or a roll title.
      if (paletteOpen || mod || event.altKey || isTypingTarget(event.target)) return;

      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        router.push("/vault/rolls/new");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, paletteOpen]);

  return (
    <>
      <VaultNav username={username} avatar={avatar} onOpenPalette={() => setPaletteOpen(true)} />
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={items}
        username={username}
      />
    </>
  );
}
