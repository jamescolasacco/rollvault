import Link from "next/link";
import Image from "next/image";
import { getServerSession } from "next-auth";
import { ArrowUpRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { ButtonLink } from "@/components/ui/Button";
import { SampleRoll } from "./SampleRoll";

export default async function Home() {
  const session = await getServerSession(authOptions);
  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-5 sm:px-10">
      <a className="skip-link" href="#portfolio">Skip to content</a>
      <header className="flex min-h-16 items-center justify-between border-b border-line-strong">
        <Link href="/" aria-label="RollVault home">
          <Image priority src="/logo.png" alt="" width={128} height={32} className="h-6 w-auto" />
        </Link>
        <nav aria-label="Account">
          <ButtonLink href={session ? "/vault" : "/login"} variant="ghost">
            {session ? "Your vault" : "Log in"} <ArrowUpRight size={15} />
          </ButtonLink>
        </nav>
      </header>
      <main id="portfolio" tabIndex={-1} className="mx-auto my-auto grid w-full max-w-2xl grid-cols-1 items-center gap-8 py-9 sm:py-12 min-[900px]:max-w-none min-[900px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] min-[900px]:gap-10 lg:gap-14">
        <section>
          <h1 className="max-w-[13ch] text-balance font-serif text-[clamp(2.9rem,13.5vw,4rem)] leading-[1.01] tracking-[-0.045em] min-[900px]:text-[clamp(3.5rem,6.9vw,6.1rem)]">
            A home for your <em className="whitespace-nowrap">film rolls.</em>
          </h1>
          <p className="mt-5 max-w-sm text-pretty text-base leading-relaxed text-text-muted">
            Keep your scans, captions and film stock together. Share a single roll or your whole portfolio with a link.
          </p>
          <ButtonLink href={session ? "/vault" : "/register"} variant="primary" size="lg" className="mt-6">
            {session ? "Open your vault" : "Create a free vault"}
          </ButtonLink>
        </section>
        <SampleRoll />
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line-strong py-5 text-sm text-text-muted">
        <span>RollVault</span>
        <a href="https://github.com/jamescolasacco/rollvault" className="underline underline-offset-4">Source code</a>
      </footer>
    </div>
  );
}
