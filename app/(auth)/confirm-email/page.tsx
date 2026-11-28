import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { AuthShell } from "../AuthShell";

export const metadata = { title: "Confirm email change", referrer: "no-referrer" as const, robots: { index: false } };

export default async function ConfirmEmail({ searchParams }: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Confirm email change" subtitle="Your new address will be used for sign-in and password recovery.">
      {typeof token === "string" && /^[a-f0-9]{64}$/.test(token) ? (
        <form action="/api/auth/email-change/confirm" method="post">
          <input type="hidden" name="token" value={token} />
          <Button type="submit" variant="primary" block>Use this email address</Button>
        </form>
      ) : <Link href="/vault/profile" className="underline">Request a fresh link in profile settings</Link>}
    </AuthShell>
  );
}
