import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseProfileLinks, readProfileLinks } from "@/lib/profileLinks";
import { isProfileRollOrder } from "@/lib/profileRollOrder";
import {
    isValidEmail,
    normalizeEmail,
} from "@/lib/account";
import {
    EMAIL_CHANGE_TOKEN_TTL_MINUTES,
    generatePasswordResetToken,
    hashSecret,
} from "@/lib/accountSecurity";
import {
    sendEmailChangeConfirmationEmail,
    sendEmailChangeNotice,
} from "@/lib/notificationDelivery";

export async function PATCH(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        if (!session.user.emailVerified) {
            return NextResponse.json({ error: "Email verification required." }, { status: 403 });
        }

        const body = await req.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
        }
        const { bio, avatar, email, currentPassword, links, profileRollOrder } = body;

        const currentUser = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: {
                id: true,
                tier: true,
                password: true,
                email: true,
                emailVerified: true,
                totpEnabled: true,
            },
        });

        if (!currentUser) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const dataToUpdate: Prisma.UserUpdateInput = {};
        if (bio !== undefined && (typeof bio !== "string" || bio.length > 280)) {
            return NextResponse.json({ error: "Bio must be at most 280 characters." }, { status: 400 });
        }
        if (bio !== undefined) dataToUpdate.bio = bio;
        if (profileRollOrder !== undefined) {
            if (!isProfileRollOrder(profileRollOrder)) {
                return NextResponse.json({ error: "Choose a valid roll order." }, { status: 400 });
            }
            dataToUpdate.profileRollOrder = profileRollOrder;
        }
        if (links !== undefined) {
            const parsed = parseProfileLinks(links, currentUser.tier === "ADMIN");
            if ("error" in parsed) {
                return NextResponse.json(parsed, { status: parsed.forbidden ? 403 : 400 });
            }
            dataToUpdate.profileLinks = parsed.links.length ? JSON.stringify(parsed.links) : null;
        }
        if (avatar === null) dataToUpdate.avatar = null;
        else if (avatar !== undefined) return NextResponse.json({ error: "Use the avatar upload form." }, { status: 400 });

        let requestedEmailChange: string | null = null;

        if (email !== undefined) {
            if (typeof email !== "string") {
                return NextResponse.json({ error: "Email must be a string." }, { status: 400 });
            }

            const normalizedEmail = normalizeEmail(email);
            if (!isValidEmail(normalizedEmail)) {
                return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
            }

            if (normalizedEmail !== currentUser.email) {
                if (typeof currentPassword !== "string" || !await bcrypt.compare(currentPassword, currentUser.password)) {
                    return NextResponse.json({ error: "Enter your current password to change email." }, { status: 403 });
                }
                const existingEmail = await prisma.user.findFirst({
                    where: {
                        email: normalizedEmail,
                        id: { not: currentUser.id },
                    },
                    select: { id: true },
                });

                if (existingEmail) {
                    return NextResponse.json(
                        { error: "An account with this email already exists." },
                        { status: 400 }
                    );
                }

                requestedEmailChange = normalizedEmail;
            }
        }

        const userSelect = {
            id: true,
            username: true,
            bio: true,
            profileLinks: true,
            profileRollOrder: true,
            tier: true,
            avatar: true,
            email: true,
            emailVerified: true,
            totpEnabled: true,
        } as const;

        const updated =
            Object.keys(dataToUpdate).length === 0
                ? await prisma.user.findUnique({
                    where: { id: session.user.id },
                    select: userSelect,
                })
                : await prisma.user.update({
                    // The tier may have changed since link validation.
                    where: { id: session.user.id, tier: links === undefined ? undefined : currentUser.tier },
                    data: dataToUpdate,
                    select: userSelect,
                });

        if (!updated) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const deliveryWarnings: string[] = [];

        if (requestedEmailChange) {
            const token = generatePasswordResetToken();
            const tokenHash = hashSecret(token);
            const expiresAt = new Date(
                Date.now() + EMAIL_CHANGE_TOKEN_TTL_MINUTES * 60 * 1000
            );
            const origin =
                process.env.APP_BASE_URL ||
                process.env.NEXTAUTH_URL;
            if (!origin) throw new Error("Set APP_BASE_URL for email delivery.");
            const confirmationLink = new URL("/confirm-email", origin);
            confirmationLink.searchParams.set("token", token);

            const issued = await prisma.$transaction(async (tx) => {
                // A password reset or another confirmed change can finish during bcrypt.
                const unchanged = await tx.user.findUnique({
                    where: {
                        id: updated.id,
                        password: currentUser.password,
                        email: currentUser.email,
                    },
                    select: { id: true },
                });
                if (!unchanged) return false;
                await tx.emailChangeToken.deleteMany({ where: { userId: updated.id, usedAt: null } });
                await tx.emailChangeToken.create({
                    data: { userId: updated.id, newEmail: requestedEmailChange, tokenHash, expiresAt },
                });
                return true;
            });
            if (!issued) {
                return NextResponse.json({ error: "Account details changed. Please log in again." }, { status: 409 });
            }

            try {
                await sendEmailChangeConfirmationEmail({
                    toEmail: requestedEmailChange,
                    confirmationLink: confirmationLink.href,
                });
            } catch (err) {
                console.error("Email change confirmation delivery failure:", err);
                await prisma.emailChangeToken.deleteMany({
                    where: {
                        userId: updated.id,
                        tokenHash,
                        usedAt: null,
                    },
                });
                deliveryWarnings.push("Could not send confirmation to the new email address.");
            }

            try {
                await sendEmailChangeNotice({
                    toEmail: currentUser.email,
                    requestedEmail: requestedEmailChange,
                });
            } catch (err) {
                console.error("Email change notice delivery failure:", err);
            }
        }

        const { profileLinks, tier, ...user } = updated;
        const payload: Record<string, unknown> = {
            success: true,
            user: { ...user, links: readProfileLinks(profileLinks, tier) },
        };
        if (requestedEmailChange && !deliveryWarnings.length) {
            payload.pendingEmailChange = requestedEmailChange;
        }
        if (deliveryWarnings.length > 0) {
            payload.deliveryWarnings = deliveryWarnings;
        }

        return NextResponse.json(payload);
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
            return NextResponse.json({ error: "Profile changed. Refresh and try again." }, { status: 409 });
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            return NextResponse.json(
                { error: "Email is already in use." },
                { status: 400 }
            );
        }

        console.error("Update profile error", error);
        return NextResponse.json({ error: "Update failed" }, { status: 500 });
    }
}
