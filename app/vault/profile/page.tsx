import { redirect } from "next/navigation";
import { requireVaultSession } from "@/lib/vaultSession";
import { PUBLIC_ROLL_FILTER } from "@/lib/rollPins";
import { prisma } from "@/lib/prisma";
import { readProfileLinks } from "@/lib/profileLinks";
import { isProfileRollOrder } from "@/lib/profileRollOrder";
import ProfileEditor from "./ProfileEditor";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const session = await requireVaultSession();

  const [user, photoCount, rolls] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        username: true,
        bio: true,
        profileLinks: true,
        profileRollOrder: true,
        avatar: true,
        tier: true,
        email: true,
        emailVerified: true,
        totpEnabled: true,
      },
    }),
    prisma.photo.count({ where: { roll: { userId: session.user.id } } }),
    prisma.roll.findMany({
      where: { userId: session.user.id, ...PUBLIC_ROLL_FILTER },
      orderBy: [{ pinOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        pinOrder: true,
        coverImage: true,
        photos: {
          take: 1,
          orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
          select: { url: true, thumbUrl: true },
        },
      },
    }),
  ]);

  if (!user) redirect("/login");

  const { profileLinks, ...profile } = user;
  const links = readProfileLinks(profileLinks, user.tier);
  const profileRollOrder = isProfileRollOrder(user.profileRollOrder) ? user.profileRollOrder : "created";
  return <ProfileEditor key={user.tier} user={{ ...profile, profileRollOrder, links, photoCount }} rolls={rolls} />;
}
