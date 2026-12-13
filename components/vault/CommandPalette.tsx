"use client";

import * as React from "react";
import { useDialogFocus } from "@/components/ui/useDialogFocus";
import { useRouter } from "next/navigation";
import { Command, defaultFilter } from "cmdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { AnimatePresence, motion } from "framer-motion";
import {
  ExternalLink,
  Film,
  FolderHeart,
  LayoutGrid,
  Plus,
  User,
} from "lucide-react";
import { fastTransition, softSpring } from "@/lib/motion";

export interface PaletteItem {
  id: string;
  title: string;
  href: string;
  kind: "roll" | "archive";
  subtitle?: string | null;
  keywords?: string[];
}

/**
 * ⌘K palette.
 *
 * Jumping to a specific roll previously meant Dashboard → View all → scroll
 * or search. This makes every roll and archive one keystroke away, which
 * matters most for the person who uses the vault daily.
 */
export function CommandPalette({
  open,
  onOpenChange,
  items,
  username,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: PaletteItem[];
  username: string;
}) {
  const router = useRouter();

  const run = React.useCallback(
    (action: () => void) => {
      onOpenChange(false);
      // Defer so the dialog's close and focus restore finish before the route
      // change yanks the tree out from under them.
      requestAnimationFrame(action);
    },
    [onOpenChange]
  );

  const focus = useDialogFocus();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fastTransition}
                className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-sm"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content {...focus} asChild forceMount aria-describedby={undefined}>
              <motion.div
                initial={{ opacity: 0, scale: 0.98, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.99, y: -4 }}
                transition={softSpring}
                className="fixed left-1/2 top-[5dvh] sm:top-[12dvh] z-[131] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-surface-overlay shadow-elev-4"
              >
                <VisuallyHidden asChild>
                  <DialogPrimitive.Title>Search your vault</DialogPrimitive.Title>
                </VisuallyHidden>

                <Command
                  loop
                  label="Search your vault"
                  filter={(value, search, keywords) =>
                    keywords?.length
                      ? defaultFilter(keywords[0], search, keywords.slice(1))
                      : defaultFilter(value, search)
                  }
                  className="[&_[cmdk-group-heading]]:label-mono [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2"
                >
                  <Command.Input
                    data-initial-focus
                    placeholder="Search rolls and archives…"
                    className="w-full border-b border-line bg-transparent px-4 py-3.5 text-base sm:text-sm text-text outline-none placeholder:text-text-faint"
                  />

                  <Command.List className="max-h-[min(60dvh,28rem)] overflow-y-auto overscroll-contain p-2">
                    <Command.Empty className="px-3 py-8 text-center text-sm text-text-faint">
                      Nothing matches that.
                    </Command.Empty>

                    <Command.Group heading="Go to">
                      <Item
                        icon={LayoutGrid}
                        label="Dashboard"
                        onSelect={() => run(() => router.push("/vault"))}
                      />
                      <Item
                        icon={Film}
                        label="All rolls"
                        onSelect={() => run(() => router.push("/vault/rolls"))}
                      />
                      <Item
                        icon={FolderHeart}
                        label="All archives"
                        onSelect={() => run(() => router.push("/vault/archives"))}
                      />
                      <Item
                        icon={User}
                        label="Profile settings"
                        onSelect={() => run(() => router.push("/vault/profile"))}
                      />
                      <Item
                        icon={ExternalLink}
                        label="View public profile"
                        onSelect={() => {
                          window.open(`/u/${username}`, "_blank", "noopener");
                          onOpenChange(false);
                        }}
                      />
                    </Command.Group>

                    <Command.Group heading="Create">
                      <Item
                        icon={Plus}
                        label="New roll"
                        shortcut="N"
                        onSelect={() => run(() => router.push("/vault/rolls/new"))}
                      />
                    </Command.Group>

                    {items.length > 0 && (
                      <Command.Group heading="Your vault">
                        {items.map((item) => (
                          <Item
                            key={`${item.kind}-${item.id}`}
                            icon={item.kind === "roll" ? Film : FolderHeart}
                            label={item.title}
                            hint={item.subtitle ?? undefined}
                            // Duplicate titles must still select distinct items.
                            value={item.href}
                            keywords={[item.title, item.kind, item.subtitle ?? "", ...(item.keywords ?? [])]}
                            onSelect={() => run(() => router.push(item.href))}
                          />
                        ))}
                      </Command.Group>
                    )}
                  </Command.List>
                </Command>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

function Item({
  icon: Icon,
  label,
  hint,
  shortcut,
  value,
  keywords,
  onSelect,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint?: string;
  shortcut?: string;
  value?: string;
  keywords?: string[];
  onSelect: () => void;
}) {
  return (
    <Command.Item
      value={value ?? label}
      keywords={keywords}
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm text-text-muted data-[selected=true]:bg-surface-hover data-[selected=true]:text-text"
    >
      <Icon className="h-4 w-4 shrink-0 text-text-faint" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint && (
        <span className="max-w-[42%] shrink-0 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-text-faint">
          {hint}
        </span>
      )}
      {shortcut && (
        <kbd className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-text-faint">
          {shortcut}
        </kbd>
      )}
    </Command.Item>
  );
}
