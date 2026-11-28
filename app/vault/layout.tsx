import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VaultChrome } from "@/components/vault/VaultChrome";
import type { PaletteItem } from "@/components/vault/CommandPalette";

export default async function VaultLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { username: true, emailVerified: true },
  });

  if (!user?.emailVerified) redirect("/login");

  // Fetched here rather than in the palette so the palette opens instantly
  // with no loading state. A vault is a few hundred rows at most.
  const [rolls, archives] = await Promise.all([
    prisma.roll.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, filmStock: true },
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
      subtitle: roll.filmStock,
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
      <VaultChrome username={user.username} items={paletteItems} />
      {/* Bottom padding clears the mobile tab bar. */}
      <main id="vault-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-8 sm:px-6 sm:pb-16">
        {children}
      </main>
    </div>
  );
}
