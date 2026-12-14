import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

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
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-4 pb-16 pt-[calc(4rem+env(safe-area-inset-top))]">
      <SiteHeader className="absolute inset-x-0 top-0 border-transparent" />

      <div className="relative z-10 w-full max-w-sm">
        <div className="rounded-xl border border-line bg-surface-raised/80 p-5 sm:p-7 shadow-elev-3 backdrop-blur-sm">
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
        <Link href="/privacy" className="mx-auto mt-1 flex min-h-11 w-fit items-center text-[13px] text-text-muted underline underline-offset-4 hover:text-text">
          Privacy policy
        </Link>
      </div>
    </main>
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
          ? "mb-4 [overflow-wrap:anywhere] rounded-md border border-critical/25 bg-critical-soft px-3 py-2.5 text-sm text-critical"
          : "mb-4 [overflow-wrap:anywhere] rounded-md border border-positive/25 bg-positive-soft px-3 py-2.5 text-sm text-positive"
      }
    >
      {children}
    </div>
  );
}
