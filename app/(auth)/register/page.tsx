"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { AuthShell, AuthNotice } from "../AuthShell";

import { validateUsername } from "@/lib/account";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Validated as you type so problems surface next to the field that caused
  // them, rather than only after a round-trip.
  const usernameError = username ? validateUsername(username) ?? undefined : undefined;

  const passwordError =
    confirmPassword && password !== confirmPassword
      ? "Passwords don't match."
      : undefined;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (usernameError || passwordError) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Registration failed.");

      router.push(
        `/login?${new URLSearchParams({ registered: "1", identifier: username.trim() })}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
      setLoading(false);
    }
  };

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
              minLength={3}
              maxLength={15}
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="filmlover99"
            />
          )}
        </Field>

        <Field label="Password" hint="Use at least 8 characters.">
          {(props) => (
            <PasswordInput
              {...props}
              required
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
          disabled={Boolean(usernameError || passwordError)}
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
