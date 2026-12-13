import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { confirmEmailVerification } from "@/lib/accountSecurity";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { code } = (await req.json().catch(() => null)) ?? {};

    if (typeof code !== "string" || !await confirmEmailVerification(session.user.id, code)) {
      return NextResponse.json(
        { message: "Code is invalid or expired. Request a new code." },
        { status: 400 }
      );
    }
    return NextResponse.json({
      message: "Email verified successfully.",
      verification: { emailVerified: true },
    });
  } catch (error) {
    console.error("Verification confirm error", error);
    return NextResponse.json({ message: "Could not verify code." }, { status: 500 });
  }
}
