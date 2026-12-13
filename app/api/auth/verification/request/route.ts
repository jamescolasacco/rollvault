import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requestEmailVerification } from "@/lib/accountSecurity";

export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        emailVerified: true,
      },
    });

    if (!user) {
      return NextResponse.json({ message: "User not found." }, { status: 404 });
    }

    if (user.emailVerified) {
      return NextResponse.json({ message: "Email is already verified." });
    }

    const verification = await requestEmailVerification(user, true);
    if (verification.status === "pending") {
      return NextResponse.json({ message: `Please wait ${verification.retryAfterSeconds}s to resend.` }, { status: 429 });
    }
    if (verification.status === "unavailable") {
      return NextResponse.json({ message: "Could not send verification code. Try again shortly." }, { status: 503 });
    }
    return NextResponse.json({ message: "Verification code sent to your email." });
  } catch (error) {
    console.error("Verification request error", error);
    return NextResponse.json({ message: "Could not send verification code." }, { status: 500 });
  }
}
