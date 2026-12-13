import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { validatePassword } from "@/lib/account";
import { hashSecret } from "@/lib/accountSecurity";

function invalidLink() {
  return NextResponse.json(
    { code: "INVALID_LINK", message: "This reset link is invalid or has expired." },
    { status: 400 }
  );
}

export async function POST(req: Request) {
  try {
    const { token, password } = (await req.json().catch(() => null)) ?? {};

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return invalidLink();
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return NextResponse.json({ message: passwordError }, { status: 400 });
    }

    const hashedToken = hashSecret(token);

    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashedToken },
    });

    if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt <= new Date()) {
      return invalidLink();
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const now = new Date();

    await prisma.$transaction([
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      }),
      prisma.emailChangeToken.deleteMany({ where: { userId: resetRecord.userId, usedAt: null } }),
      prisma.user.update({
        where: { id: resetRecord.userId },
        data: {
          password: hashedPassword,
          totpPendingSecret: null,
          failedSignInAttempts: 0,
          lockoutUntil: null,
        },
      }),
      prisma.passwordResetToken.updateMany({
        where: { userId: resetRecord.userId, usedAt: null },
        data: { usedAt: now },
      }),
    ]);

    return NextResponse.json({ message: "Password updated successfully." });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return invalidLink();
    }
    console.error("Reset password error", error);
    return NextResponse.json({ message: "Unable to reset password." }, { status: 500 });
  }
}
