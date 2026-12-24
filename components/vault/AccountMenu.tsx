"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";
import { ChevronDown, ExternalLink, LogOut, ShieldCheck, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { SignOutDialog } from "./SignOutDialog";

const ITEM = cn(
  "flex min-h-11 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-sm text-text-muted outline-none sm:min-h-9",
  "data-[highlighted]:bg-surface-hover data-[highlighted]:text-text"
);
const ICON = "h-4 w-4 shrink-0 text-text-faint";

/**
 * The top-right corner is where people look for their own account, so editing
 * comes first here and the public page is a labelled item that opens a new tab.
 */
export function AccountMenu({
  username,
  avatar,
  active,
}: {
  username: string;
  avatar: string | null;
  active: boolean;
}) {
  const [signOutOpen, setSignOutOpen] = React.useState(false);
  const signOutNext = React.useRef(false);
  const trigger = React.useRef<HTMLButtonElement>(null);

  return (
    <>
      {/* Not modal: the page behind keeps its scrollbar, so the header can't shift. */}
      <MenuPrimitive.Root modal={false}>
        <MenuPrimitive.Trigger
          ref={trigger}
          aria-label={`${username}, account menu`}
          className={cn(
            "group inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-1.5 text-sm transition-colors sm:h-10",
            "hover:bg-surface-hover hover:text-text data-[state=open]:bg-surface-hover data-[state=open]:text-text",
            active ? "bg-surface-hover text-text" : "text-text-muted"
          )}
        >
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-inset ring-1 ring-line-strong">
            {avatar ? (
              <Image
                src={avatar}
                alt=""
                fill
                sizes="28px"
                unoptimized={avatar.startsWith("data:")}
                className="object-cover"
              />
            ) : (
              <User className="h-4 w-4 text-text-faint" />
            )}
          </span>
          <span className="hidden max-w-36 truncate md:block">{username}</span>
          <ChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-text-faint transition-transform duration-(--dur-fast) group-data-[state=open]:rotate-180 sm:block" />
        </MenuPrimitive.Trigger>

        <MenuPrimitive.Portal>
          <MenuPrimitive.Content
            align="end"
            sideOffset={6}
            collisionPadding={8}
            className="rv-popper z-[120] min-w-56 rounded-lg border border-line bg-surface-overlay p-1 shadow-elev-3"
            onCloseAutoFocus={(event) => {
              // The sticky header sits inside the page's scroll padding, so a
              // plain focus() would scroll the page by half a screen.
              event.preventDefault();
              if (document.activeElement === document.body) {
                trigger.current?.focus({ preventScroll: true });
              }
              // Open the dialog once focus is back on the trigger, so closing
              // the dialog returns there instead of to a removed menu item.
              if (signOutNext.current) setSignOutOpen(true);
              signOutNext.current = false;
            }}
          >
            <MenuPrimitive.Label className="truncate px-2.5 pb-1.5 pt-2 text-xs text-text-faint md:hidden">
              {username}
            </MenuPrimitive.Label>
            <MenuPrimitive.Item asChild className={ITEM}>
              <Link href="/vault/profile">
                <User className={ICON} />
                Edit profile
              </Link>
            </MenuPrimitive.Item>
            <MenuPrimitive.Item asChild className={ITEM}>
              <Link href="/vault/profile#account">
                <ShieldCheck className={ICON} />
                Account and security
              </Link>
            </MenuPrimitive.Item>
            <MenuPrimitive.Item asChild className={ITEM}>
              <Link href={`/u/${username}`} target="_blank">
                <ExternalLink className={ICON} />
                View public page
              </Link>
            </MenuPrimitive.Item>
            <MenuPrimitive.Separator className="my-1 h-px bg-line" />
            <MenuPrimitive.Item className={ITEM} onSelect={() => { signOutNext.current = true; }}>
              <LogOut className={ICON} />
              Sign out
            </MenuPrimitive.Item>
          </MenuPrimitive.Content>
        </MenuPrimitive.Portal>
      </MenuPrimitive.Root>

      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </>
  );
}
