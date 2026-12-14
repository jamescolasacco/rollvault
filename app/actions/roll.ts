"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { parseNewRoll } from "@/lib/rollDetails";
import { earliestCapture, type CapturePatch } from "@/lib/photoCapture";
import { deleteImageFiles, type ProcessedImage } from "@/lib/images";
import { claimStagedImage } from "@/lib/stagedImages";
import { MAX_STAGED_PHOTOS } from "@/lib/uploadLimits";
import { AWAITING_FIRST_BATCH, FREE_TIER_PHOTO_LIMIT, MAX_ORDER_INDEX, photoUploadId, UPLOAD_ID } from "@/lib/uploadPolicy";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

type Slot = { uploadId: string; orderIndex: number };
type Batch = { batchId: string; ready: Slot[] };

function readBatch(form: FormData): Batch | null {
    const batchId = form.get("batchId");
    const ready = form.get("ready");
    if (typeof batchId !== "string" || !UPLOAD_ID.test(batchId) || typeof ready !== "string") return null;
    let slots: unknown;
    try { slots = JSON.parse(ready); } catch { return null; }
    if (!Array.isArray(slots) || slots.length > MAX_STAGED_PHOTOS) return null;
    const ids = new Set<string>();
    const positions = new Set<number>();
    for (const item of slots) {
        if (typeof item?.uploadId !== "string" || !UPLOAD_ID.test(item.uploadId) ||
            !Number.isInteger(item.orderIndex) || item.orderIndex < 0 || item.orderIndex > MAX_ORDER_INDEX ||
            ids.has(item.uploadId.toLowerCase()) || positions.has(item.orderIndex)) return null;
        ids.add(item.uploadId.toLowerCase());
        positions.add(item.orderIndex);
    }
    return { batchId, ready: slots };
}

async function insertRoll(formData: FormData, batch?: Batch) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) redirect("/login");

    const parsed = parseNewRoll(formData);
    if ("error" in parsed) return { error: parsed.error };
    const userId = session.user.id;
    const id = crypto.randomUUID();
    const slug = Array.from(crypto.getRandomValues(new Uint8Array(18)))
        .map(b => (b % 36).toString(36))
        .join("");

    const automatic = parsed.data.isDigital && !parsed.data.dateDeveloped && !formData.has("manualExportDate");
    const claimed: (Slot & { image: ProcessedImage & CapturePatch })[] = [];
    let saved = 0;
    try {
        if (batch) {
            const owner = await prisma.user.findUnique({
                where: { id: userId }, select: { emailVerified: true },
            });
            if (!owner) return { error: "Sign in again to upload photos." };
            const lock = buildUploadVerificationMessage(owner);
            if (lock) return { error: lock };

            // Only pick up images already processed. No transfer or image work
            // blocks creation, and a missing file can resume from the editor.
            for (let start = 0; start < batch.ready.length; start += 8) {
                const group = batch.ready.slice(start, start + 8);
                const images = await Promise.all(group.map(slot =>
                    claimStagedImage(userId, batch.batchId, slot.uploadId, !!parsed.data.isDigital)
                        .catch(() => null)
                ));
                images.forEach((image, index) => {
                    if (image) claimed.push({ ...group[index], image });
                });
            }
        }

        // Keep filesystem work outside SQLite's write transaction. Recheck
        // capacity here because other tabs may have filled the vault meanwhile.
        saved = await prisma.$transaction(async tx => {
            let take = claimed.length;
            if (take) {
                const owner = await tx.user.findUniqueOrThrow({
                    where: { id: userId }, select: { emailVerified: true, tier: true },
                });
                if (!owner.emailVerified) throw new Error("Upload verification changed");
                if (owner.tier === "FREE") {
                    const count = await tx.photo.count({ where: { roll: { userId } } });
                    take = Math.min(take, Math.max(0, FREE_TIER_PHOTO_LIMIT - count));
                }
            }
            const photos = claimed.slice(0, take).map(({ uploadId, orderIndex, image }) => ({
                ...image, id: photoUploadId(id, uploadId), orderIndex,
            }));
            // Derive the saved day from attached photos only. An expired or
            // over-quota preview must never set a collection's export date.
            const firstDay = automatic ? earliestCapture(photos) : null;
            await tx.roll.create({
                data: {
                    ...parsed.data, id, slug, userId,
                    dateDeveloped: firstDay ? new Date(firstDay) : parsed.data.dateDeveloped,
                    autoExportBatchId: automatic ? batch?.batchId ?? AWAITING_FIRST_BATCH : null,
                    photos: take ? { createMany: { data: photos } } : undefined,
                },
                select: { id: true },
            });
            return take;
        });
    } catch (error) {
        console.error("Roll creation failed", error);
        return { error: "Couldn’t save this roll. Your selection is still here. Try again." };
    } finally {
        await Promise.all(claimed.slice(saved).map(({ image }) => deleteImageFiles(image.url)));
    }

    revalidatePath("/vault", "layout");
    return { id, attached: claimed.slice(0, saved).map(slot => slot.uploadId) };
}

export async function createRoll(_previous: string | null, formData: FormData): Promise<string | null> {
    const result = await insertRoll(formData);
    if (result.error !== undefined) return result.error;
    redirect(`/vault/rolls/${result.id}`);
}

export async function createRollWithPhotos(formData: FormData) {
    const batch = readBatch(formData);
    if (!batch) return { error: "Invalid selection. Choose your photos again." };
    return insertRoll(formData, batch);
}
