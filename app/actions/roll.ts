"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { parseNewRoll } from "@/lib/rollDetails";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function insertRoll(formData: FormData) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) redirect("/login");

    const parsed = parseNewRoll(formData);
    if ("error" in parsed) return { error: parsed.error };

    // Generate a random 18-char alphanumeric slug (e.g. "ft3ng8gd9se0hh4fr3")
    const slug = Array.from(crypto.getRandomValues(new Uint8Array(18)))
        .map(b => (b % 36).toString(36))
        .join('');

    const roll = await prisma.roll.create({
        data: {
            ...parsed.data,
            slug,
            userId: session.user.id,
        },
    });

    revalidatePath("/vault", "layout");
    return { id: roll.id };
}

export async function createRoll(_previous: string | null, formData: FormData): Promise<string | null> {
    const result = await insertRoll(formData);
    if (result.error !== undefined) return result.error;
    redirect(`/vault/rolls/${result.id}`);
}

// Return the destination before navigating so the browser can hand its
// chosen files directly to the existing per-file upload queue.
export async function createCollection(formData: FormData) {
    formData.set("isDigital", "true");
    return insertRoll(formData);
}
