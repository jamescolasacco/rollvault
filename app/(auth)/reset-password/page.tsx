import ResetPasswordForm from "./ResetPasswordForm";

export const metadata = {
  title: "Reset password",
  referrer: "no-referrer" as const,
  robots: { index: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const validToken = typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
  return <ResetPasswordForm token={validToken ? token : ""} />;
}
