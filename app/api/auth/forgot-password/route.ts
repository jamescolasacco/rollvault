import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  hasAtLeastOneIdentifierCandidate,
  parseSignInIdentifier,
} from "@/lib/account";
import {
  generatePasswordResetToken,
  hashSecret,
  PASSWORD_RESET_TTL_MINUTES,
  VERIFICATION_CODE_COOLDOWN_SECONDS,
} from "@/lib/accountSecurity";
import { sendPasswordResetEmail } from "@/lib/notificationDelivery";

const GENERIC_RESPONSE =
  "If that account exists, check your inbox and spam folder for a reset link. Allow a minute before requesting another.";

export async function POST(req: Request) {
  try {
    const { identifier } = (await req.json().catch(() => null)) ?? {};
    if (!identifier || typeof identifier !== "string") {
      return NextResponse.json({ message: "Identifier is required." }, { status: 400 });
    }

    const rawIdentifier = identifier.trim();
    const candidates = parseSignInIdentifier(identifier);
    if (!hasAtLeastOneIdentifierCandidate(candidates)) {
      return NextResponse.json({ message: GENERIC_RESPONSE }, { status: 200 });
    }

    const orConditions: Array<{ email?: string; username?: string }> = [];
    if (candidates.email) orConditions.push({ email: candidates.email });
    if (candidates.username) orConditions.push({ username: candidates.username });
    if (candidates.username && rawIdentifier !== candidates.username) {
      orConditions.push({ username: rawIdentifier });
    }

    const user = await prisma.user.findFirst({
      where: { OR: orConditions },
      select: { id: true, email: true },
    });

    if (user) {
      const token = generatePasswordResetToken();
      const issued = await prisma.$transaction(async (tx) => {
        const current = await tx.user.findUnique({ where: { id: user.id }, select: { email: true } });
        if (current?.email !== user.email) return false;
        const recent = await tx.passwordResetToken.findFirst({
          where: { userId: user.id, createdAt: { gt: new Date(Date.now() - VERIFICATION_CODE_COOLDOWN_SECONDS * 1000) } },
          select: { id: true },
        });
        if (recent) return false;
        await tx.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
        await tx.passwordResetToken.create({ data: {
          userId: user.id,
          tokenHash: hashSecret(token),
          expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000),
        } });
        return true;
      });
      if (issued) {
        const url = new URL("/reset-password", process.env.APP_BASE_URL || process.env.NEXTAUTH_URL);
        url.searchParams.set("token", token);
        await sendPasswordResetEmail({ toEmail: user.email, resetLink: url.href })
          .catch((error) => console.error("Password reset delivery failed:", error));
      }
    }
    return NextResponse.json({ message: GENERIC_RESPONSE });
  } catch (error) {
    console.error("Forgot password error", error);
    return NextResponse.json({ message: "Request failed." }, { status: 500 });
  }
}
