import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";
import {
    hasAtLeastOneIdentifierCandidate,
    parseSignInIdentifier,
} from "./account";
import {
    confirmEmailVerification,
    hashSecret,
    requestEmailVerification,
} from "./accountSecurity";
import { verifyTotpCode } from "./totp";
import { pruneExpiredUnverifiedAccounts } from "./accountLifecycle";

const MAX_FAILED_SIGN_INS = 5;
const LOCKOUT_MINUTES = 15;

export const authOptions: NextAuthOptions = {
    session: { strategy: "jwt" },
    pages: {
        signIn: "/login",
    },
    providers: [
        CredentialsProvider({
            name: "credentials",
            credentials: {
                identifier: { label: "Email / Username", type: "text" },
                password: { label: "Password", type: "password" },
                emailCode: { label: "Email Verification Code", type: "text" },
                resend: { label: "Resend verification code", type: "text" },
                totpCode: { label: "Authenticator Code", type: "text" },
            },
            async authorize(credentials) {
                if (typeof credentials?.identifier !== "string" || typeof credentials?.password !== "string" ||
                    !credentials.identifier || !credentials.password) return null;
                await pruneExpiredUnverifiedAccounts();

                const rawIdentifier = credentials.identifier.trim();
                const candidates = parseSignInIdentifier(credentials.identifier);
                if (!hasAtLeastOneIdentifierCandidate(candidates)) return null;

                const orConditions: Array<{ email?: string; username?: string }> = [];
                if (candidates.email) orConditions.push({ email: candidates.email });
                if (candidates.username) orConditions.push({ username: candidates.username });
                if (candidates.username && rawIdentifier !== candidates.username) {
                    orConditions.push({ username: rawIdentifier });
                }

                const user = await prisma.user.findFirst({
                    where: { OR: orConditions },
                });

                if (!user) return null;

                const now = new Date();
                if (user.lockoutUntil && user.lockoutUntil > now) {
                    return null;
                }

                const registerFailedAttempt = async () => {
                    await prisma.$transaction(async (tx) => {
                        // Use the latest count, even if another attempt finished during bcrypt.
                        const current = await tx.user.findUnique({
                            where: { id: user.id, password: user.password },
                            select: { failedSignInAttempts: true, lockoutUntil: true },
                        });
                        const time = Date.now();
                        if (!current || (current.lockoutUntil && current.lockoutUntil.getTime() > time)) return;
                        const attempts = current.lockoutUntil ? 1 : current.failedSignInAttempts + 1;
                        await tx.user.update({
                            where: { id: user.id },
                            data: {
                                failedSignInAttempts: attempts,
                                lockoutUntil: attempts >= MAX_FAILED_SIGN_INS
                                    ? new Date(time + LOCKOUT_MINUTES * 60 * 1000)
                                    : null,
                            },
                        });
                    });
                };

                const isValid = await bcrypt.compare(credentials.password, user.password);
                if (!isValid) {
                    await registerFailedAttempt();
                    return null;
                }

                if (!user.emailVerified) {
                    const emailCode = typeof credentials.emailCode === "string" ? credentials.emailCode.trim() : "";
                    if (!emailCode) {
                        const verification = await requestEmailVerification(user, credentials.resend === "1");
                        const reason = verification.status === "unavailable"
                            ? "EMAIL_VERIFICATION_UNAVAILABLE"
                            : "EMAIL_VERIFICATION_REQUIRED";
                        throw new Error(`${reason}:${verification.retryAfterSeconds}`);
                    }

                    if (!await confirmEmailVerification(user.id, emailCode)) {
                        await registerFailedAttempt();
                        throw new Error("EMAIL_VERIFICATION_INVALID");
                    }

                    user.emailVerified = true;
                }

                if (user.totpEnabled) {
                    const code = typeof credentials.totpCode === "string" ? credentials.totpCode.trim() : "";
                    if (!code) {
                        throw new Error("MFA_REQUIRED");
                    }

                    if (!user.totpSecret) {
                        await registerFailedAttempt();
                        return null;
                    }

                    const validTotp = verifyTotpCode({
                        secret: user.totpSecret,
                        code,
                    });
                    if (!validTotp) {
                        await registerFailedAttempt();
                        throw new Error("MFA_INVALID");
                    }
                }

                if (user.failedSignInAttempts > 0 || user.lockoutUntil) {
                    await prisma.user.update({
                        where: { id: user.id },
                        data: {
                            failedSignInAttempts: 0,
                            lockoutUntil: null,
                        },
                    });
                }

                return {
                    id: user.id,
                    email: user.email,
                    name: user.username,
                    emailVerified: user.emailVerified,
                    mfaEnabled: user.totpEnabled,
                    credentialVersion: hashSecret(user.password),
                };
            },
        }),
    ],
    callbacks: {
        async session({ session, token }) {
            if (session.user && token.id) {
                session.user.email = token.email;
                session.user.id = token.id as string;
                session.user.name = token.name as string;
                session.user.emailVerified = Boolean(token.emailVerified);
                session.user.mfaEnabled = Boolean(token.mfaEnabled);
            }
            return session;
        },
        async jwt({ token, user }) {
            if (user) {
                token.credentialVersion = user.credentialVersion;
                token.id = user.id;
                token.name = user.name;
                token.emailVerified = Boolean(user.emailVerified);
                token.mfaEnabled = Boolean(user.mfaEnabled);
            } else {
                if (!token.id || !token.credentialVersion) throw new Error("Sign in again.");
                const current = await prisma.user.findUnique({
                    where: { id: token.id },
                    select: { email: true, emailVerified: true, password: true, totpEnabled: true },
                });
                if (!current?.emailVerified || hashSecret(current.password) !== token.credentialVersion ||
                    (current.totpEnabled && !token.mfaEnabled)) {
                    throw new Error("Sign in again.");
                }
                token.email = current.email;
                token.emailVerified = true;
                token.mfaEnabled = current.totpEnabled;
            }
            return token;
        },
    },
};
