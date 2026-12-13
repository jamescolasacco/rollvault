"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { normalizeOneTimeCode } from "@/lib/account";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

interface AccountSecurityCardProps {
  user: {
    email: string;
    emailVerified: boolean;
    totpEnabled: boolean;
  };
}

export default function AccountSecurityCard({ user }: AccountSecurityCardProps) {
  const [email, setEmail] = useState(user.email);
  const [activeEmail, setActiveEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [emailVerified, setEmailVerified] = useState(user.emailVerified);
  const [totpEnabled, setTotpEnabled] = useState(user.totpEnabled);

  const [emailCode, setEmailCode] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isCodeSending, setIsCodeSending] = useState(false);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [mfaStatus, setMfaStatus] = useState(false);

  const [mfaSetupSecret, setMfaSetupSecret] = useState("");
  const [mfaSetupUri, setMfaSetupUri] = useState("");
  const [mfaSetupCode, setMfaSetupCode] = useState("");
  const [isMfaSettingUp, setIsMfaSettingUp] = useState(false);
  const [isMfaEnabling, setIsMfaEnabling] = useState(false);
  const [disableMfaPassword, setDisableMfaPassword] = useState("");
  const [disableMfaCode, setDisableMfaCode] = useState("");
  const [isMfaDisabling, setIsMfaDisabling] = useState(false);

  const emailChanged = email.trim().toLowerCase() !== activeEmail;
  const mfaBusy = isMfaEnabling || isMfaSettingUp || isMfaDisabling;

  const clearStatus = (forMfa = false) => {
    setMfaStatus(forMfa);
    setMessage("");
    setError("");
  };

  const handleContactSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailChanged || mfaBusy || isSaving) return;
    clearStatus();
    setIsSaving(true);

    try {
      const res = await fetch("/api/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, currentPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to save contact settings.");
      }

      setActiveEmail(data.user.email);
      setCurrentPassword("");
      if (data.pendingEmailChange) setEmail(data.user.email);
      setEmailVerified(Boolean(data.user.emailVerified));
      setTotpEnabled(Boolean(data.user.totpEnabled));

      if (data.pendingEmailChange) {
        setMessage(`Confirmation sent to ${data.pendingEmailChange}. Your current email remains active until confirmed.`);
      }

      if (Array.isArray(data.deliveryWarnings) && data.deliveryWarnings.length > 0) {
        setError(data.deliveryWarnings.join(" "));
      }
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Unable to save contact settings.";
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const requestEmailCode = async () => {
    clearStatus();
    setIsCodeSending(true);
    try {
      const res = await fetch("/api/auth/verification/request", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Unable to send verification code.");
      }
      setMessage(data.message || "Verification code sent.");
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Unable to send verification code.";
      setError(errorMessage);
    } finally {
      setIsCodeSending(false);
    }
  };

  const verifyEmailCode = async () => {
    clearStatus();
    setIsVerifyingEmail(true);

    try {
      const res = await fetch("/api/auth/verification/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: emailCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Verification failed.");
      }

      setEmailVerified(Boolean(data.verification.emailVerified));
      setEmailCode("");
      setMessage(data.message || "Email verified.");
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Verification failed.";
      setError(errorMessage);
    } finally {
      setIsVerifyingEmail(false);
    }
  };

  const startMfaSetup = async () => {
    clearStatus(true);
    setIsMfaSettingUp(true);
    try {
      const res = await fetch("/api/auth/mfa/setup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not start authenticator setup.");
      }

      setMfaSetupSecret(data.secret || "");
      setMfaSetupUri(data.otpauthUrl || "");
      setMfaSetupCode("");
      setMessage(data.message || "Authenticator setup key generated.");
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Could not start authenticator setup.";
      setError(errorMessage);
    } finally {
      setIsMfaSettingUp(false);
    }
  };

  const enableMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    clearStatus(true);
    setIsMfaEnabling(true);
    try {
      const res = await fetch("/api/auth/mfa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: mfaSetupCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not enable authenticator app.");
      }

      setTotpEnabled(true);
      setMfaSetupSecret("");
      setMfaSetupUri("");
      setMfaSetupCode("");
      // Enabling MFA invalidates every password-only session, including this one.
      const callbackUrl = "/login?mfa=enabled";
      await signOut({ redirect: false, callbackUrl }).catch(() => undefined);
      window.location.replace(callbackUrl);
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Could not enable authenticator app.";
      setError(errorMessage);
    } finally {
      setIsMfaEnabling(false);
    }
  };

  const disableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    clearStatus(true);
    setIsMfaDisabling(true);
    try {
      const res = await fetch("/api/auth/mfa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: disableMfaPassword,
          code: disableMfaCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not disable authenticator app.");
      }

      setTotpEnabled(false);
      setDisableMfaPassword("");
      setDisableMfaCode("");
      setMessage(data.message || "Authenticator app disabled.");
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Could not disable authenticator app.";
      setError(errorMessage);
    } finally {
      setIsMfaDisabling(false);
    }
  };

  const verificationBadgeClasses = (verified: boolean) =>
    verified
      ? "bg-positive-soft text-positive border border-positive/25"
      : "bg-surface-inset text-text-muted border border-line";

  const status = (error || message) && (
    <div
      role={error ? "alert" : "status"}
      className={`rounded-md border p-3 text-sm [overflow-wrap:anywhere] ${error
        ? "bg-critical-soft border-critical/25 text-critical"
        : "bg-positive-soft border-positive/25 text-positive"}`}
    >
      {error || message}
    </div>
  );

  return (
    <div className="space-y-6 rounded-xl border border-line bg-surface-raised p-4 sm:p-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight">Account security</h2>
        <p className="text-sm text-text-muted">
          Your current email stays active until you confirm the new address.
        </p>
      </div>

      {!mfaStatus && status}
      <form onSubmit={handleContactSave} className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="account-email" className="text-sm font-medium text-text">Email</label>
            {emailVerified && !emailChanged && (
              <span className={`rounded-full px-2 py-1 font-mono text-xs ${verificationBadgeClasses(true)}`}>VERIFIED</span>
            )}
          </div>
          <Input
            id="account-email"
            autoComplete="email"
            type="email"
            readOnly={isSaving}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (e.target.value.trim().toLowerCase() === activeEmail) setCurrentPassword("");
            }}
            placeholder="you@example.com"
            required
          />
        </div>
        {emailChanged && (
          <>
            <div className="space-y-2">
              <label htmlFor="change-password" className="text-sm font-medium">Current password</label>
              <PasswordInput
                id="change-password"
                autoComplete="current-password"
                readOnly={isSaving}
                required
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" loading={isSaving} disabled={mfaBusy}>
              Send confirmation link
            </Button>
          </>
        )}
      </form>

      {!emailVerified && (
        <div className="rounded-lg border border-line p-4 space-y-3">
          <p className="text-sm font-semibold">Verify your email</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              type="text"
              inputMode="numeric"
              value={emailCode}
              onChange={(e) => setEmailCode(normalizeOneTimeCode(e.target.value))}
              aria-label="Email verification code"
              placeholder="6-digit code"
              pattern="[0-9]{6}"
            />
            <Button
              type="button"
              variant="primary"
              disabled={isVerifyingEmail || emailCode.length !== 6}
              onClick={verifyEmailCode}
            >
              {isVerifyingEmail ? "Verifying..." : "Verify"}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" disabled={isCodeSending} onClick={requestEmailCode}>
              {isCodeSending ? "Sending..." : "Send Email Code"}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-4 border-t border-line pt-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Authenticator app</p>
            <p className="text-xs text-text-muted mt-1">
              Use an app like Google Authenticator or 1Password to add a second step when you log in.
            </p>
          </div>
          <span className={`text-xs px-2 py-1 rounded-full font-mono ${verificationBadgeClasses(totpEnabled)}`}>
            {totpEnabled ? "ENABLED" : "DISABLED"}
          </span>
        </div>

        {mfaStatus && status}
        {!totpEnabled ? (
          <div className="space-y-4">
            {!mfaSetupSecret ? (
              <Button type="button" variant="secondary" disabled={isSaving || mfaBusy} onClick={startMfaSetup}>
                {isMfaSettingUp ? "Generating..." : "Generate setup key"}
              </Button>
            ) : (
              <form className="space-y-3" onSubmit={enableMfa}>
                <p className="text-sm text-text-muted">
                  Add this key to your authenticator app, then enter its 6-digit code. Once enabled, you’ll log in again.
                </p>
                <div className="bg-black/30 rounded-md border border-line p-3">
                  <p className="text-xs font-mono break-all select-all">{mfaSetupSecret}</p>
                </div>
                {mfaSetupUri && (
                  <a
                    href={mfaSetupUri}
                    className="text-xs text-accent underline underline-offset-4 break-all"
                  >
                    Open in authenticator app
                  </a>
                )}
                <div className="flex flex-col sm:flex-row gap-3">
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={mfaSetupCode}
                    onChange={(e) => setMfaSetupCode(normalizeOneTimeCode(e.target.value))}
                    aria-label="Authenticator setup code"
                    autoComplete="one-time-code"
                    placeholder="6-digit authenticator code"
                    pattern="[0-9]{6}"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isSaving || mfaBusy || mfaSetupCode.length !== 6}
                  >
                    {isMfaEnabling ? "Enabling..." : "Enable authenticator"}
                  </Button>
                </div>
                <Button type="button" variant="secondary" disabled={isSaving || mfaBusy} onClick={startMfaSetup}>
                  Regenerate key
                </Button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={disableMfa} className="space-y-3">
            <p className="text-sm text-text-muted">
              To disable MFA, enter your password and current authenticator code.
            </p>
            <PasswordInput
              value={disableMfaPassword}
              onChange={(e) => setDisableMfaPassword(e.target.value)}
              aria-label="Current password"
              autoComplete="current-password"
              placeholder="Current password"
              required
            />
            <Input
              type="text"
              inputMode="numeric"
              value={disableMfaCode}
              onChange={(e) => setDisableMfaCode(normalizeOneTimeCode(e.target.value))}
              aria-label="Current authenticator code"
              autoComplete="one-time-code"
              placeholder="Current 6-digit code"
              pattern="[0-9]{6}"
              required
            />
            <Button type="submit" variant="secondary" disabled={isSaving || mfaBusy || disableMfaCode.length !== 6}>
              {isMfaDisabling ? "Disabling..." : "Disable authenticator"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
