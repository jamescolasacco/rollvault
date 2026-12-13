import { requireVaultSession } from "@/lib/vaultSession";
import { prisma } from "@/lib/prisma";
import { VaultChrome } from "@/components/vault/VaultChrome";
import { MetadataHistoryProvider } from "@/components/vault/MetadataHistory";
import { frameKeywords } from "@/lib/filmFormats";
import { recentMetadata } from "@/lib/metadataSearch";
import type { PaletteItem } from "@/components/vault/CommandPalette";

export default async function VaultLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireVaultSession();
  // Fetched here rather than in the palette so the palette opens instantly
  // with no loading state. A vault is a few hundred rows at most.
  const [rolls, archives] = await Promise.all([
    prisma.roll.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, filmStock: true, filmFormat: true, frameSize: true, camera: true, lens: true, lab: true, iso: true },
    }),
    prisma.archive.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true },
    }),
  ]);

  const paletteItems: PaletteItem[] = [
    ...rolls.map((roll) => ({
      id: roll.id,
      title: roll.title,
      href: `/vault/rolls/${roll.id}`,
      kind: "roll" as const,
      subtitle: roll.filmStock || roll.camera || "Roll",
      keywords: [roll.filmFormat, roll.frameSize, ...frameKeywords(roll.filmFormat, roll.frameSize), roll.camera, roll.lens, roll.lab, roll.iso ? `ISO ${roll.iso}` : null]
        .filter((value): value is string => Boolean(value)),
    })),
    ...archives.map((archive) => ({
      id: archive.id,
      title: archive.title,
      href: `/vault/archives/${archive.id}`,
      kind: "archive" as const,
      subtitle: "Archive",
    })),
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <a className="skip-link" href="#vault-content">Skip to vault content</a>
      <VaultChrome username={session.user.name} items={paletteItems} />
      {/* Bottom padding clears the mobile tab bar. */}
      <main id="vault-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 sm:pb-16 sm:pt-8">
        <MetadataHistoryProvider history={recentMetadata(rolls)}>
          {children}
        </MetadataHistoryProvider>
      </main>
    </div>
  );
}
