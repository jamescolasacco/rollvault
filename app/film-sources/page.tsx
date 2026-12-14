import { SiteHeader } from "@/components/SiteHeader";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { filmStocks } from "@/lib/filmStocks";

export const metadata = { title: "Film catalog" };

export default function FilmSourcesPage() {
  return (
    <>
      <SiteHeader>
        <Link href="/vault" className="ml-auto inline-flex min-h-11 items-center gap-2 text-sm text-text">
          <ArrowLeft aria-hidden size={15} /> Your vault
        </Link>
      </SiteHeader>
      <main className="mx-auto max-w-xl space-y-7 px-6 py-12 text-sm leading-relaxed text-text-muted sm:py-20">
        <header className="space-y-2">
          <p className="label-mono text-accent">Film catalog</p>
          <h1 className="text-3xl font-semibold tracking-tight text-text">
            {filmStocks.length.toLocaleString("en-US")} film names
          </h1>
          <p>
            Search by the name on the box, including discontinued films, regional brands,
            instant films and cinema stocks. Different labels can share an emulsion.
            Some films have no single speed, so you can always enter your own ISO.
          </p>
        </header>
        <section className="space-y-3 border-t border-line pt-6 [&_a]:text-text [&_a]:underline [&_a]:underline-offset-4">
          <h2 className="text-base font-medium text-text">Sources and credits</h2>
          <p>
            The supplementary catalog adapts{" "}
            <a href="https://github.com/dxdatabase/Open-source-film-database">The Big Film Database</a>
            {" "}© 2018 Dxdatabase and{" "}
            <a href="https://github.com/Merinorus/Open-source-film-database">Antoine Merino’s extension</a>.
            RollVault selected and merged records, standardized names, separated speeds and added search aliases.
            The adapted catalog is available under{" "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
          </p>
          <p>
            Other references include the{" "}
            <a href="https://filmpackagingarchive.com/">Film Packaging Archive</a> by dekuNukem and contributors,
            manufacturer data sheets and historical film guides. The download lists the source for each
            supplementary entry. It contains no personal roll data or packaging images.
          </p>
        </section>
        <a href="/film-archive.json" download className="inline-flex items-center gap-2 rounded-md border border-line-strong px-4 py-2 text-text hover:bg-surface-hover">
          <Download size={15} /> Download supplementary catalog
        </a>
      </main>
    </>
  );
}
