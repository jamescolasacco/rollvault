import Link from "next/link";
import Image from "next/image";
import { getServerSession } from "next-auth";
import { ArrowUpRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { ButtonLink } from "@/components/ui/Button";
import { DEMO_FRAMES, DEMO_ROLL } from "./demo/demoData";

export default async function Home() {
  const session = await getServerSession(authOptions);
  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-5 sm:px-10">
      <a className="skip-link" href="#portfolio">Skip to content</a>
      <header className="flex min-h-16 items-center justify-between border-b border-line-strong">
        <Link href="/" aria-label="RollVault home">
          <Image src="/logo.png" alt="" width={128} height={32} className="h-6 w-auto" />
        </Link>
        <nav aria-label="Account">
          <ButtonLink href={session ? "/vault" : "/login"} variant="ghost">
            {session ? "Your vault" : "Log in"} <ArrowUpRight size={15} />
          </ButtonLink>
        </nav>
      </header>
      <main id="portfolio" tabIndex={-1} className="my-auto grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <section>
          <h1 className="max-w-[12ch] font-serif text-[clamp(3.3rem,7vw,6.6rem)] leading-[0.98] tracking-[-0.045em]">
            A home for your film rolls.
          </h1>
          <p className="mt-6 max-w-sm text-base leading-relaxed text-text-muted">
            Keep scans, captions and film stock together. Share one roll or your whole portfolio with a link.
          </p>
          <ButtonLink href={session ? "/vault" : "/register"} variant="primary" size="lg" className="mt-7">
            {session ? "Open your vault" : "Create a free vault"}
          </ButtonLink>
        </section>
        <Link href="/demo" className="group block" aria-label={`Open sample roll: ${DEMO_ROLL.title}`}>
          <figure>
            <div className="relative aspect-[3/2] overflow-hidden bg-surface-raised">
              <Image src={DEMO_FRAMES[0].url} alt={DEMO_FRAMES[0].caption ?? ""} fill priority sizes="(min-width: 1024px) 57vw, 100vw" className="object-cover" />
            </div>
            <div aria-hidden className="mt-2 grid grid-cols-4 gap-2">
              {DEMO_FRAMES.slice(1).map((frame) => (
                <div key={frame.id} className="relative aspect-[2/1] overflow-hidden bg-surface-raised">
                  <Image src={frame.url} alt="" fill sizes="(min-width: 1024px) 15vw, 25vw" className="object-cover" />
                </div>
              ))}
            </div>
            <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-line-strong pt-3">
              <span className="font-serif text-xl">{DEMO_ROLL.title}</span>
              <span className="inline-flex items-center gap-1 text-sm text-text-muted underline underline-offset-4 group-hover:text-text">Open sample roll <ArrowUpRight size={15} /></span>
            </figcaption>
          </figure>
        </Link>
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line-strong py-5 text-sm text-text-muted">
        <span>RollVault</span>
        <a href="https://github.com/jamescolasacco/rollvault" className="underline underline-offset-4">Source code</a>
      </footer>
    </div>
  );
}
