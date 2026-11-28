"use client";

import { Suspense, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { AuthShell, AuthNotice } from "../AuthShell";

const EMAIL_RESEND_COOLDOWN_SECONDS = 60;

function parseEmailVerificationRequiredError(error: string): number | null {
  const match = /^EMAIL_VERIFICATION_REQUIRED(?::(\d+))?$/.exec(error);
  if (!match) return null;

  const raw = match[1]
    ? Number.parseInt(match[1], 10)
    : EMAIL_RESEND_COOLDOWN_SECONDS;
  return Number.isFinite(raw) && raw >= 0 ? raw : EMAIL_RESEND_COOLDOWN_SECONDS;
}

type Step = "credentials" | "emailVerification" | "mfa";

/**
 * Status messages carried in the query string (post-registration, email
 * change outcomes) are read through useSearchParams rather than parsed from
 * window.location inside an effect. The old approach set state synchronously
 * on mount, which triggers a cascading render.
 */
function initialNotice(params: URLSearchParams): {
  message: string;
  error: string;
} {
  const emailChange = params.get("emailChange");

  if (params.get("registered") === "1") {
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

export default function LoginPage() {
  // useSearchParams opts the subtree into client-side rendering, so Next
  // requires a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const notice = initialNotice(new URLSearchParams(searchParams.toString()));

  const [identifier, setIdentifier] = useState(
    () => searchParams.get("identifier") ?? ""
  );
  const [password, setPassword] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [step, setStep] = useState<Step>("credentials");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState(notice.error);
  const [message, setMessage] = useState(notice.message);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timeout = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timeout);
  }, [cooldown]);


  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const res = await signIn("credentials", {
      identifier,
      password,
      ...(step === "emailVerification" ? { emailCode } : {}),
      ...(step === "mfa" ? { totpCode } : {}),
      redirect: false,
    }).catch(() => undefined);

    if (!res) {
      setError("Could not reach the login service. Try again.");
      setLoading(false);
      return;
    }
    if (!res.error && res.ok) {
      router.push("/vault");
      router.refresh();
      return;
    }

    const verificationCooldown = parseEmailVerificationRequiredError(res.error ?? "");
    if (verificationCooldown !== null) {
      setStep("emailVerification");
      setCooldown(verificationCooldown);
      setMessage(
        verificationCooldown >= EMAIL_RESEND_COOLDOWN_SECONDS
          ? "Enter the 6-digit code we just emailed you."
          : `Use the latest code from your email. You can resend in ${verificationCooldown}s.`
      );
    } else if (res.error === "EMAIL_VERIFICATION_INVALID") {
      setStep("emailVerification");
      setError("That code is invalid or expired.");
    } else if (res.error === "MFA_REQUIRED") {
      setStep("mfa");
      setMessage("Password accepted. Enter your authenticator code.");
    } else if (res.error === "MFA_INVALID") {
      setStep("mfa");
      setError("Invalid authenticator code.");
    } else {
      setError("Invalid email/username or password.");
    }

    setLoading(false);
  };

  const resendCode = async () => {
    if (cooldown > 0) return;
    setLoading(true);
    setError("");
    setMessage("");

    const res = await signIn("credentials", { identifier, password, redirect: false }).catch(() => undefined);

    if (res?.ok && !res.error) {
      router.replace("/vault");
    } else if (res?.error) {
      const verificationCooldown = parseEmailVerificationRequiredError(res.error);
      if (verificationCooldown !== null) {
        setCooldown(verificationCooldown);
        setMessage(
          verificationCooldown >= EMAIL_RESEND_COOLDOWN_SECONDS
            ? "Verification code sent. Check your email."
            : `Please wait ${verificationCooldown}s before requesting another.`
        );
      } else {
        setError("Couldn't resend the code. Re-enter your details.");
        setStep("credentials");
        setCooldown(0);
      }
    } else {
      setError("Could not reach the login service. Try again.");
    }

    setLoading(false);
  };

  const subtitle =
    step === "credentials"
      ? undefined
      : step === "emailVerification"
        ? "Verify your email to continue"
        : "Two-factor authentication";

  return (
    <AuthShell
      title="Log in"
      subtitle={subtitle}
      footer={
        <>
          New to RollVault?{" "}
          <Link
            href="/register"
            className="text-text underline underline-offset-4 transition-colors hover:text-accent"
          >
            Create an account
          </Link>
        </>
      }
    >
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      {message && <AuthNotice tone="success">{message}</AuthNotice>}

      <form onSubmit={handleSubmit} className="space-y-4">
        {step === "credentials" && (
          <>
            <Field label="Email or username">
              {(props) => (
                <Input
                  {...props}
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com"
                />
              )}
            </Field>

            <Field label="Password">
              {(props) => (
                <PasswordInput
                  {...props}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              )}
            </Field>
          </>
        )}

        {step === "emailVerification" && (
          <>
            <Field label="Verification code" hint="Sent to your email address.">
              {(props) => (
                <Input
                  {...props}
                  required
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value)}
                  placeholder="000000"
                  className="text-center font-mono text-lg tracking-[0.4em]"
                />
              )}
            </Field>

            <Button
              type="button"
              variant="secondary"
              block
              disabled={loading || cooldown > 0}
              onClick={resendCode}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </Button>
          </>
        )}

        {step === "mfa" && (
          <>
            <Field label="Authenticator code">
              {(props) => (
                <Input
                  {...props}
                  required
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="000000"
                  className="text-center font-mono text-lg tracking-[0.4em]"
                />
              )}
            </Field>

            <Button
              type="button"
              variant="secondary"
              block
              disabled={loading}
              onClick={() => {
                setStep("credentials");
                setTotpCode("");
                setError("");
                setMessage("");
              }}
            >
              Back
            </Button>
          </>
        )}

        <Button type="submit" variant="primary" block loading={loading}>
          {step === "credentials" ? "Log in" : "Verify"}
        </Button>
      </form>

      {step === "credentials" && (
        <p className="mt-4 text-center text-sm">
          <Link
            href="/forgot-password"
            className="text-text-muted underline underline-offset-4 transition-colors hover:text-accent"
          >
            Forgot password?
          </Link>
        </p>
      )}
    </AuthShell>
  );
}
