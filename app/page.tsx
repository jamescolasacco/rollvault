import Link from "next/link";
import Image from "next/image";
import { getServerSession } from "next-auth";
import { ArrowRight, Film } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { DEMO_FRAMES } from "./demo/demoData";

export default async function Home() {
  const session = await getServerSession(authOptions);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="RollVault home">
            <Image
              src="/logo.png"
              alt="RollVault"
              width={128}
              height={32}
              priority
              className="h-6 w-auto"
            />
          </Link>

          <nav className="flex items-center gap-2">
            {session ? (
              <Link href="/vault">
                <Button variant="primary" size="sm">
                  Your vault
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Log in
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="primary" size="sm">
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-accent/[0.06] blur-[130px]"
        />

        <section className="relative mx-auto w-full max-w-3xl px-4 pb-16 pt-20 text-center sm:px-6 sm:pt-28">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-raised px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              Now in public beta
            </span>
          </Reveal>

          <Reveal delay={0.06}>
            <h1 className="mt-7 text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
              Your film,
              <br />
              <span className="font-serif italic text-text-subtle">
                beautifully displayed.
              </span>
            </h1>
          </Reveal>

          <Reveal delay={0.1}>
            <p className="mx-auto mt-6 max-w-lg text-pretty text-base leading-relaxed text-text-muted sm:text-lg">
              RollVault is the home for your analog photography. Upload your
              developed rolls, keep the details that matter, and share a
              portfolio that gets out of the way of the work.
            </p>
          </Reveal>

          <Reveal delay={0.14}>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href={session ? "/vault" : "/register"} className="w-full sm:w-auto">
                <Button variant="primary" size="lg" block>
                  {session ? "Go to your vault" : "Start your vault"}
                  <Film className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/demo" className="w-full sm:w-auto">
                <Button variant="secondary" size="lg" block>
                  See a roll
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </Reveal>
        </section>

        {/* A strip of real frames, sized and lit the way the actual viewer
            renders them — not a stylised approximation of it. */}
        <Reveal delay={0.2} y={24} className="relative pb-24">
          <div className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto px-[max(1rem,calc(50vw-32rem))] pb-4 sm:gap-6">
            {DEMO_FRAMES.map((frame, i) => (
              <div
                key={frame.id}
                className="relative aspect-[3/2] w-64 shrink-0 snap-center overflow-hidden rounded-sm bg-surface-inset ring-1 ring-line shadow-[0_20px_50px_-24px_rgba(0,0,0,0.9)] sm:w-96"
              >
                <Image
                  src={frame.url}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 256px, 384px"
                  priority={i < 2}
                  className="object-cover"
                />
                <span className="absolute left-3 top-3 font-mono text-[9px] tracking-[0.18em] text-white/45">
                  FRAME {String(i + 1).padStart(2, "0")}
                </span>
              </div>
            ))}
          </div>

          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-surface to-transparent sm:w-32"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-surface to-transparent sm:w-32"
          />
        </Reveal>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 sm:flex-row sm:px-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-text-faint">
            RollVault — a free service for film photographers
          </p>
          <nav className="flex items-center gap-5 text-sm text-text-muted">
            <Link href="/demo" className="transition-colors hover:text-text">
              Demo
            </Link>
            <Link href="/login" className="transition-colors hover:text-text">
              Log in
            </Link>
            <a
              href="https://github.com/jamescolasacco/rollvault"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-text"
            >
              Source
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
