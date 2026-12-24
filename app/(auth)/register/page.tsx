"use client";

import { useState } from "react";
import { LoginForm } from "../LoginForm";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { AuthShell, AuthNotice } from "../AuthShell";

import { validatePassword, validateUsername } from "@/lib/account";

export default function RegisterPage() {
  const [registration, setRegistration] = useState<{
    username: string;
    email: string;
    retryAfterSeconds: number;
    deliveryFailed: boolean;
  }>();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Validated as you type so problems surface next to the field that caused
  // them, rather than only after a round-trip.
  const usernameError = username ? validateUsername(username) ?? undefined : undefined;

  const passwordLengthError = password.length >= 8 ? validatePassword(password) : undefined;
  const passwordError =
    confirmPassword && password !== confirmPassword
      ? "Passwords don't match."
      : undefined;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (usernameError || passwordLengthError || passwordError) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Registration failed.");

      // Keep the password only in this form's memory until verification.
      setRegistration({
        username: data.user.username,
        email: data.user.email,
        retryAfterSeconds: data.retryAfterSeconds,
        deliveryFailed: Boolean(data.deliveryWarnings?.length),
      });
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
      setLoading(false);
    }
  };

  if (registration) {
    return (
      <LoginForm
        initialIdentifier={registration.username}
        registration={{
          password,
          retryAfterSeconds: registration.retryAfterSeconds,
          onRestart: () => { setRegistration(undefined); setLoading(false); },
        }}
        notice={registration.deliveryFailed
          ? { message: "", error: "Account created, but we couldn't send a code. Try resending shortly." }
          : { message: `Enter the 6-digit code sent to ${registration.email}. It expires in 15 minutes.`, error: "" }}
      />
    );
  }

  return (
    <AuthShell
      title="Create your vault"
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-text underline underline-offset-4 transition-colors hover:text-accent"
          >
            Log in
          </Link>
        </>
      }
    >
      {error && <AuthNotice tone="error">{error}</AuthNotice>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email">
          {(props) => (
            <Input
              {...props}
              type="email"
              required
              readOnly={loading}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          )}
        </Field>

        <Field
          label="Username"
          hint="3–15 characters. Start and end with a letter or number."
          error={usernameError}
        >
          {(props) => (
            <Input
              {...props}
              required
              readOnly={loading}
              minLength={3}
              maxLength={15}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="filmlover99"
            />
          )}
        </Field>

        <Field label="Password" hint="Use at least 8 characters." error={passwordLengthError}>
          {(props) => (
            <PasswordInput
              {...props}
              required
              readOnly={loading}
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          )}
        </Field>

        <Field label="Confirm password" error={passwordError}>
          {(props) => (
            <PasswordInput
              {...props}
              required
              readOnly={loading}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
            />
          )}
        </Field>

        <Button
          type="submit"
          variant="primary"
          block
          loading={loading}
          disabled={Boolean(usernameError || passwordLengthError || passwordError)}
        >
          Create account
        </Button>

        <p className="text-center text-xs text-text-faint">
          Verify your email within 24 hours to open your vault. After that, unverified accounts expire.
        </p>
      </form>
    </AuthShell>
  );
}
