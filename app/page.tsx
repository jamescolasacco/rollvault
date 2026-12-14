import Link from "next/link";
import { getServerSession } from "next-auth";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";
import { authOptions } from "@/lib/auth";
import { SampleRoll } from "./SampleRoll";

export default async function Home() {
  const session = await getServerSession(authOptions);
  return (
    <div className="flex min-h-dvh flex-col">
      <a className="skip-link" href="#portfolio">Skip to content</a>
      <SiteHeader>
        <nav aria-label="Account" className="ml-auto">
          <ButtonLink href={session ? "/vault" : "/login"} variant="ghost" className="-mr-3 h-11">
            {session ? "Your vault" : "Log in"} <ArrowUpRight aria-hidden size={15} />
          </ButtonLink>
        </nav>
      </SiteHeader>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-6">
        <main id="portfolio" tabIndex={-1} className="mx-auto my-auto grid w-full max-w-xl items-center gap-8 py-8 sm:gap-12 sm:py-12 min-[900px]:max-w-none min-[900px]:grid-cols-[minmax(0,4fr)_minmax(0,5.5fr)] lg:gap-16">
          <section>
            <h1 className="font-serif text-[clamp(2.8rem,13vw,4.75rem)] leading-[1.02] tracking-[-0.05em] min-[900px]:text-[clamp(3.65rem,6.6vw,5.25rem)]">
              Your photos,<br />
              <em>roll by roll.</em>
            </h1>
            <p className="mt-5 max-w-[37ch] text-pretty text-base leading-relaxed text-text-muted sm:mt-6 sm:text-[1.0625rem]">
              Organize film scans and digital photos into rolls. Share a single roll or your entire portfolio with one link.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1 sm:mt-8">
              <ButtonLink href={session ? "/vault" : "/register"} variant="primary" size="lg" className="h-11 gap-2 rounded-md px-4 text-sm sm:h-12 sm:px-5 sm:text-[0.9375rem]">
                {session ? "Open your vault" : "Create a free vault"} <ArrowRight size={16} aria-hidden />
              </ButtonLink>
              <Link href="/demo" className="group inline-flex min-h-11 items-center gap-1 text-sm font-medium text-text-muted transition-colors hover:text-text">
                View sample roll <ArrowUpRight size={15} aria-hidden className="motion-safe:transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </section>
          <SampleRoll />
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-4 border-t border-line pt-2 pb-[calc(.5rem+env(safe-area-inset-bottom))] text-[13px] text-text-faint sm:py-3">
          <span>© {new Date().getFullYear()} RollVault</span>
          <nav aria-label="Footer" className="flex items-center gap-5 sm:gap-7">
            <Link href="/privacy" className="inline-flex min-h-11 items-center text-text-muted underline underline-offset-4 hover:text-text">Privacy</Link>
            <a href="https://github.com/jamescolasacco/rollvault" className="inline-flex min-h-11 items-center gap-1 hover:text-text">
              Source code <ArrowUpRight aria-hidden size={13} />
            </a>
          </nav>
        </footer>
      </div>
    </div>
  );
}
