import crypto from "crypto";
import { prisma } from "./prisma";
import { sendEmailVerificationCode } from "./notificationDelivery";

export const VERIFICATION_CODE_LENGTH = 6;
export const VERIFICATION_CODE_TTL_MINUTES = 15;
export const VERIFICATION_CODE_COOLDOWN_SECONDS = 60;
export const VERIFICATION_MAX_ATTEMPTS = 5;
export const PASSWORD_RESET_TTL_MINUTES = 30;
export const EMAIL_CHANGE_TOKEN_TTL_MINUTES = 60;

export function hashSecret(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function generateNumericCode(length = VERIFICATION_CODE_LENGTH): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += crypto.randomInt(0, 10).toString();
  }
  return code;
}

export function generatePasswordResetToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function cooldownRemaining(createdAt: Date, now = Date.now()) {
  const end = createdAt.getTime() + VERIFICATION_CODE_COOLDOWN_SECONDS * 1000;
  return Math.max(0, Math.ceil((end - now) / 1000));
}

type EmailVerification = {
  status: "sent" | "pending" | "unavailable";
  retryAfterSeconds: number;
};

export async function requestEmailVerification(
  user: { id: string; email: string },
  resend = false
): Promise<EmailVerification> {
  const verification = await prisma.$transaction(async (tx) => {
    const latest = await tx.verificationCode.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    const now = new Date();
    if (latest) {
      const retryAfterSeconds = cooldownRemaining(latest.createdAt, now.getTime());
      const active = !latest.consumedAt && latest.expiresAt > now && latest.attempts < VERIFICATION_MAX_ATTEMPTS;
      // Returning to login should never silently replace a code the user just received.
      if (retryAfterSeconds || (active && !resend)) {
        return { status: active ? "pending" : "unavailable", retryAfterSeconds } as const;
      }
    }

    await tx.verificationCode.updateMany({
      where: { userId: user.id, consumedAt: null },
      data: { consumedAt: now },
    });

    const code = generateNumericCode();
    const { id } = await tx.verificationCode.create({
      data: {
        userId: user.id,
        codeHash: hashSecret(code),
        createdAt: now,
        expiresAt: new Date(now.getTime() + VERIFICATION_CODE_TTL_MINUTES * 60 * 1000),
      },
    });
    return { status: "created", id, code, createdAt: now } as const;
  });

  if (verification.status !== "created") return verification;

  // The provider can take several seconds. Keep network I/O outside SQLite's write transaction.
  let status: EmailVerification["status"] = "sent";
  try {
    await sendEmailVerificationCode({ toEmail: user.email, code: verification.code });
  } catch (error) {
    console.error("Email verification delivery failed:", error);
    status = "unavailable";
    await prisma.verificationCode.updateMany({
      where: { id: verification.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  }
  return {
    status,
    retryAfterSeconds: cooldownRemaining(verification.createdAt),
  };
}

export async function confirmEmailVerification(userId: string, code: string) {
  if (!/^\d{6}$/.test(code)) return false;
  return prisma.$transaction(async (tx) => {
    // Read and consume inside one transaction. A second submission cannot
    // reuse the code or overwrite the attempt count after a resend.
    const latest = await tx.verificationCode.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    const now = new Date();
    if (!latest || latest.consumedAt || latest.expiresAt <= now || latest.attempts >= VERIFICATION_MAX_ATTEMPTS) {
      return false;
    }
    const matches = hashSecret(code) === latest.codeHash;
    await tx.verificationCode.update({
      where: { id: latest.id },
      data: {
        attempts: { increment: 1 },
        consumedAt: matches || latest.attempts + 1 >= VERIFICATION_MAX_ATTEMPTS ? now : null,
      },
    });
    if (!matches) return false;

    await tx.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });
    return true;
  });
}
