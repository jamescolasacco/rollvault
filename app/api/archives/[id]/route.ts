import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function authorize(id: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: "Unauthorized", status: 401 } as const;

  const archive = await prisma.archive.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });

  if (!archive || archive.userId !== session.user.id) {
    return { error: "Not found", status: 404 } as const;
  }

  return { archive } as const;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await authorize(id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const body = await req.json();
    const title = typeof body.title === "string" ? body.title.trim() : undefined;

    if (title !== undefined && !title) {
      return NextResponse.json(
        { error: "An archive needs a name." },
        { status: 400 }
      );
    }

    const updated = await prisma.archive.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: title.slice(0, 80) }),
        ...(body.description !== undefined && {
          description:
            typeof body.description === "string" && body.description.trim()
              ? body.description.trim().slice(0, 300)
              : null,
        }),
        ...(body.showOnProfile !== undefined && {
          showOnProfile: Boolean(body.showOnProfile),
        }),
      },
      select: {
        id: true,
        title: true,
        description: true,
        showOnProfile: true,
      },
    });

    return NextResponse.json({ archive: updated });
  } catch (error) {
    console.error("Archive update error", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await authorize(id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    // Rolls are only disconnected, never destroyed — the confirmation copy
    // promises exactly this.
    await prisma.archive.delete({ where: { id } });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Archive delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
