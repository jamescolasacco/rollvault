import { LoginForm } from "../LoginForm";

export const metadata = { title: "Log in" };

function initialNotice(params: Record<string, string | string[] | undefined>): {
  message: string;
  error: string;
} {
  const emailChange = params.emailChange;
  if (params.mfa === "enabled") {
    return { message: "Authenticator enabled. Log in again with your password and a fresh code.", error: "" };
  }

  if (params.registered === "1") {
    return { message: "Account created. Log in to verify your email.", error: "" };
  }
  if (emailChange === "success") {
    return {
      message: "Email updated. Log in with your new email or your username.",
      error: "",
    };
  }
  if (emailChange === "expired") {
    return {
      message: "",
      error: "That confirmation link expired. Request the change again.",
    };
  }
  if (emailChange === "taken") {
    return { message: "", error: "That email is no longer available." };
  }
  if (emailChange === "invalid") {
    return { message: "", error: "Invalid email confirmation link." };
  }
  return { message: "", error: "" };
}

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <LoginForm
      initialIdentifier={typeof params.identifier === "string" ? params.identifier : ""}
      notice={initialNotice(params)}
    />
  );
}
