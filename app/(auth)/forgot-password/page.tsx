"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { AuthShell, AuthNotice } from "../AuthShell";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Request failed.");

      setMessage(data.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn't process that request."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll email you a link"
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
      {message && <AuthNotice tone="success">{message}</AuthNotice>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          label="Email or username"
        >
          {(props) => (
            <Input
              {...props}
              required
              autoFocus
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={loading}
              value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); setMessage(""); }}
              placeholder="you@example.com"
            />
          )}
        </Field>

        <Button type="submit" variant="primary" block loading={loading}>
          Send reset link
        </Button>
      </form>
    </AuthShell>
  );
}
