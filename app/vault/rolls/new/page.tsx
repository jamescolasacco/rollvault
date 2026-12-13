import Link from "next/link";
import { ArrowLeft, Film } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { NewRollControls } from "./NewRollControls";

export const metadata = { title: "New roll" };

export default function NewRollPage() {
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <Reveal className="space-y-5">
        <Link
          href="/vault/rolls"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-text-faint transition-colors hover:text-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All rolls
        </Link>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft">
            <Film className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Load a new roll
            </h1>
            <p className="mt-0.5 text-sm text-text-muted">
              Only the title is required. Choose a suggestion or type your own details.
            </p>
          </div>
        </div>
      </Reveal>

      <Reveal delay={0.06}>
        <NewRollControls />
      </Reveal>
    </div>
  );
}
