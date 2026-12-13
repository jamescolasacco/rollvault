import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const archives = await prisma.archive.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      showOnProfile: true,
      rolls: { select: { id: true } },
    },
  });

  return NextResponse.json({ archives });
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (
      !body || typeof body !== "object" || Array.isArray(body) ||
      (body.description != null && typeof body.description !== "string") ||
      (body.showOnProfile !== undefined && typeof body.showOnProfile !== "boolean")
    ) {
      return NextResponse.json({ error: "Invalid archive details." }, { status: 400 });
    }
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    if (!title) {
      return NextResponse.json(
        { error: "Give the archive a name." },
        { status: 400 }
      );
    }

    const archive = await prisma.archive.create({
      data: {
        title: title.slice(0, 80),
        description: description.slice(0, 300) || null,
        showOnProfile: body.showOnProfile ?? true,
        userId: session.user.id,
      },
      select: { id: true, title: true, description: true, showOnProfile: true },
    });

    // Wrapped rather than returned bare so the shape matches every other
    // endpoint and errors can travel alongside data.
    return NextResponse.json({ archive }, { status: 201 });
  } catch (error) {
    console.error("Archive create error", error);
    return NextResponse.json({ error: "Couldn't create the archive." }, { status: 500 });
  }
}
