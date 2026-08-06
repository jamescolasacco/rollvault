import Link from "next/link";
import Image from "next/image";
import { Reveal } from "@/components/ui/Reveal";

/**
 * Shared chrome for the auth routes, so the four of them stop each
 * re-declaring their own logo placement, glow and card.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/5 blur-[120px]"
      />

      <Link
        href="/"
        aria-label="RollVault home"
        className="absolute left-5 top-6 sm:left-8 sm:top-8"
      >
        <Image
          src="/logo.png"
          alt="RollVault"
          width={128}
          height={32}
          priority
          className="h-6 w-auto opacity-80 transition-opacity hover:opacity-100"
        />
      </Link>

      <Reveal className="relative z-10 w-full max-w-sm">
        <div className="rounded-xl border border-line bg-surface-raised/80 p-7 shadow-elev-3 backdrop-blur-sm">
          <div className="mb-6 text-center">
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            {subtitle && (
              <p className="mt-1.5 text-sm text-text-muted">{subtitle}</p>
            )}
          </div>

          {children}
        </div>

        {footer && (
          <p className="mt-5 text-center text-sm text-text-muted">{footer}</p>
        )}
      </Reveal>
    </div>
  );
}

/** Inline status message shared by the auth forms. */
export function AuthNotice({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "mb-4 rounded-md border border-critical/25 bg-critical-soft px-3 py-2.5 text-sm text-critical"
          : "mb-4 rounded-md border border-positive/25 bg-positive-soft px-3 py-2.5 text-sm text-positive"
      }
    >
      {children}
    </div>
  );
}
