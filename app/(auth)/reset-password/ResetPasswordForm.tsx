"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { validatePassword } from "@/lib/account";
import { AuthShell, AuthNotice } from "../AuthShell";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [invalidLink, setInvalidLink] = useState(!token);
  const lengthError = password.length >= 8 ? validatePassword(password) : undefined;
  const mismatch =
    confirmPassword && password !== confirmPassword
      ? "Passwords don't match."
      : undefined;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (invalidLink || mismatch || lengthError) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();

      if (data.code === "INVALID_LINK") {
        setInvalidLink(true);
        setPassword("");
        setConfirmPassword("");
        return;
      }
      if (!res.ok) throw new Error(data.message || "Couldn't reset password.");

      setMessage(data.message || "Password reset. You can log in now.");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn't reset password."
      );
    } finally {
      setLoading(false);
    }
  };

  if (message || invalidLink) {
    return (
      <AuthShell title={message ? "Password updated" : "Reset link invalid or expired"}>
        <p className="mb-4 text-sm text-text-muted">{message ? "Sign in with your new password." : "Request a fresh link to choose a new password."}</p>
        <Link className="underline underline-offset-4" href={message ? "/login" : "/forgot-password"}>{message ? "Log in" : "Request reset link"}</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      footer={
        <Link
          href="/login"
          className="text-text underline underline-offset-4 transition-colors hover:text-accent"
        >
          Back to log in
        </Link>
      }
    >
      {error && <AuthNotice tone="error">{error}</AuthNotice>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="New password" hint="Use at least 8 characters." error={lengthError}>
          {(props) => (
            <PasswordInput
              {...props}
              required
              readOnly={loading}
              minLength={8}
              autoFocus
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          )}
        </Field>

        <Field label="Confirm new password" error={mismatch}>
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
          disabled={Boolean(mismatch || lengthError)}
        >
          Reset password
        </Button>
      </form>
    </AuthShell>
  );
}
