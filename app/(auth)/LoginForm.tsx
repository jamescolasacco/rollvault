"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { normalizeOneTimeCode } from "@/lib/account";
import { AuthShell, AuthNotice } from "./AuthShell";

type Step = "credentials" | "emailVerification" | "mfa";
type LoginProps = {
  initialIdentifier: string;
  notice: { message: string; error: string };
  registration?: { password: string; retryAfterSeconds: number; onRestart: () => void };
};

export function LoginForm({ initialIdentifier, notice, registration }: LoginProps) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState(registration?.password ?? "");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>(registration ? "emailVerification" : "credentials");
  const [cooldown, setCooldown] = useState(registration?.retryAfterSeconds ?? 0);
  const [resendAt, setResendAt] = useState(() => cooldown ? Date.now() + cooldown * 1000 : 0);
  const [error, setError] = useState(notice.error);
  const [message, setMessage] = useState(notice.message);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!resendAt) return;
    // Timers can be suspended while a user switches to their email app.
    const tick = () => {
      const remaining = Math.ceil((resendAt - Date.now()) / 1000);
      setCooldown(Math.max(0, remaining));
      if (remaining <= 0) setResendAt(0);
    };
    const interval = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [resendAt]);

  const submit = async (resend = false) => {
    if (loading || (resend && cooldown > 0)) return;
    setLoading(true);
    setError("");
    setMessage("");

    const res = await signIn("credentials", {
      identifier,
      password,
      ...(resend && { resend: "1" }),
      ...(!resend && step === "emailVerification" && { emailCode: code }),
      ...(step === "mfa" && { totpCode: code }),
      callbackUrl: "/vault",
      redirect: false,
    }).catch(() => undefined);

    if (!res) {
      setError("Could not reach the login service. Try again.");
      setLoading(false);
      return;
    }
    if (!res.error && res.ok) {
      router.replace("/vault");
      router.refresh();
      return;
    }

    const verification = /^EMAIL_VERIFICATION_(REQUIRED|UNAVAILABLE):(\d+)$/.exec(res.error ?? "");
    if (verification) {
      setStep("emailVerification");
      setCode("");
      const seconds = Number(verification[2]);
      setCooldown(seconds);
      setResendAt(Date.now() + seconds * 1000);
      if (verification[1] === "UNAVAILABLE") {
        setError("We couldn’t send a verification code. Try resending it shortly.");
      } else {
        setMessage("Enter the latest 6-digit code from your email.");
      }
    } else if (res.error === "EMAIL_VERIFICATION_INVALID" || res.error === "MFA_INVALID") {
      setCode("");
      setError(res.error === "MFA_INVALID" ? "Invalid code. Try a fresh authenticator code." : "That code is invalid or expired.");
    } else if (res.error === "MFA_REQUIRED") {
      setStep("mfa");
      setCode("");
      setMessage("Password accepted. Enter your authenticator code.");
    } else {
      setStep("credentials");
      setCode("");
      setCooldown(0);
      setResendAt(0);
      setError(res.error === "CredentialsSignin"
        ? "Check your login details. After 5 failed attempts, wait 15 minutes or reset your password."
        : "Could not log in right now. Please try again.");
    }
    setLoading(false);
  };

  const verification = step === "emailVerification";
  const credentials = step === "credentials";

  return (
    <AuthShell
      title={credentials ? "Log in" : verification ? "Verify your email" : "Two-factor authentication"}
      footer={
        credentials ? (
          <>
            New to RollVault?{" "}
            {/* After a failed first login this form is already on /register. */}
            <Link href="/register" onClick={registration?.onRestart} className="text-text underline underline-offset-4 transition-colors hover:text-accent">
              Create an account
            </Link>
          </>
        ) : (
          <button
            type="button"
            disabled={loading}
            className="text-text underline underline-offset-4 transition-colors hover:text-accent"
            onClick={() => {
              if (registration) {
                router.replace("/login");
                return;
              }
              setStep("credentials");
              setCode("");
              setPassword("");
              setError("");
              setMessage("");
              setCooldown(0);
              setResendAt(0);
            }}
          >
            Back to log in
          </button>
        )
      }
    >
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      {message && <AuthNotice tone="success">{message}</AuthNotice>}

      <form onSubmit={(event) => { event.preventDefault(); void submit(); }} className="space-y-4">
        {credentials ? (
          <>
            <Field label="Email or username">
              {(props) => (
                <Input
                  {...props}
                  required
                  readOnly={loading}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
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
                  readOnly={loading}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              )}
            </Field>
          </>
        ) : (
          <Field key={step} label={verification ? "Verification code" : "Authenticator code"}>
            {(props) => (
              <Input
                {...props}
                required
                readOnly={loading}
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                value={code}
                onChange={(e) => setCode(normalizeOneTimeCode(e.target.value))}
                placeholder="000000"
                className="text-center font-mono text-lg tracking-[0.4em]"
              />
            )}
          </Field>
        )}
        <Button type="submit" variant="primary" block loading={loading} disabled={!credentials && code.length !== 6}>
          {credentials ? "Log in" : "Verify"}
        </Button>
        {verification && (
          <Button
            type="button"
            variant="secondary"
            block
            disabled={loading || cooldown > 0}
            onClick={() => submit(true)}
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </Button>
        )}
      </form>

      {credentials && (
        <p className="mt-4 text-center text-sm">
          <Link href="/forgot-password" className="text-text-muted underline underline-offset-4 transition-colors hover:text-accent">
            Forgot password?
          </Link>
        </p>
      )}
    </AuthShell>
  );
}
