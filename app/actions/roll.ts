"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createRoll(formData: FormData) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) redirect("/login");

    const rawTitle = formData.get("title");
    const rawDescription = formData.get("description");
    const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
    if (!title || title.length > 120) throw new Error("Enter a title of 1 to 120 characters.");
    const description = typeof rawDescription === "string" ? rawDescription.trim().slice(0, 600) : null;

    // Generate a random 18-char alphanumeric slug (e.g. "ft3ng8gd9se0hh4fr3")
    const slug = Array.from(crypto.getRandomValues(new Uint8Array(18)))
        .map(b => (b % 36).toString(36))
        .join('');

    const roll = await prisma.roll.create({
        data: {
            title,
            slug,
            description,
            showOnProfile: formData.get("showOnProfile") !== "false",
            userId: session.user.id,
        },
    });

    revalidatePath("/vault", "layout");
    redirect(`/vault/rolls/${roll.id}`);
}
