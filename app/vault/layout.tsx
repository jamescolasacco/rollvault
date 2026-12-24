import { vaultCaptures } from "@/lib/vaultCaptures";
import { requireVaultSession } from "@/lib/vaultSession";
import { prisma } from "@/lib/prisma";
import { VaultChrome } from "@/components/vault/VaultChrome";
import { MetadataHistoryProvider } from "@/components/vault/MetadataHistory";
import { ROLL_METADATA_SELECT } from "@/lib/rollCardSelect";
import { recentMetadata, rollKeywords } from "@/lib/metadataSearch";
import type { PaletteItem } from "@/components/vault/CommandPalette";

export default async function VaultLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireVaultSession();
  // Fetched here rather than in the palette so the palette opens instantly
  // with no loading state. A vault is a few hundred rows at most.
  const [captures, account, rolls, archives] = await Promise.all([
    vaultCaptures(session.user.id),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { avatar: true } }),
    prisma.roll.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, ...ROLL_METADATA_SELECT },
    }),
    prisma.archive.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true },
    }),
  ]);

  const history = recentMetadata(rolls.flatMap((roll) => roll.isDigital
    ? (captures.groups.get(roll.id) ?? []).map((photo) => ({ ...roll, ...photo }))
    : [roll]));

  const paletteItems: PaletteItem[] = [
    ...rolls.map(captures.summarize).map((roll) => ({
      id: roll.id,
      title: roll.title,
      href: `/vault/rolls/${roll.id}`,
      kind: "roll" as const,
      subtitle: roll.filmStock || roll.camera || (roll.isDigital ? "Digital" : "Roll"),
      keywords: rollKeywords(roll),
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
      <VaultChrome username={session.user.name} avatar={account?.avatar ?? null} items={paletteItems} />
      {/* Bottom padding clears the mobile tab bar. */}
      <main id="vault-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 sm:pb-16 sm:pt-8">
        <MetadataHistoryProvider history={history}>
          {children}
        </MetadataHistoryProvider>
      </main>
    </div>
  );
}
