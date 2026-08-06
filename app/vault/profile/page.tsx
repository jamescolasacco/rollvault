import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ProfileEditor from "./ProfileEditor";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const [user, photoCount, rolls] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        username: true,
        bio: true,
        avatar: true,
        tier: true,
        email: true,
        emailVerified: true,
        totpEnabled: true,
      },
    }),
    prisma.photo.count({ where: { roll: { userId: session.user.id } } }),
    prisma.roll.findMany({
      where: { userId: session.user.id },
      orderBy: [{ pinOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        pinOrder: true,
        coverImage: true,
        showOnProfile: true,
        photos: {
          take: 1,
          orderBy: { orderIndex: "asc" },
          select: { url: true, thumbUrl: true, blurDataUrl: true },
        },
      },
    }),
  ]);

  if (!user) redirect("/login");

  return <ProfileEditor user={{ ...user, photoCount }} rolls={rolls} />;
}
