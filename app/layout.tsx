import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = localFont({
  src: "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "../node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
  variable: "--font-geist-mono",
  display: "swap",
});

const sourceSerif = localFont({
  src: [
    { path: "../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2", style: "normal" },
    { path: "../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2", style: "italic" },
  ],
  variable: "--font-editorial",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c0c0f",
};

const APP_URL = process.env.APP_BASE_URL || "http://localhost:3012";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "RollVault",
    template: "%s · RollVault",
  },
  description:
    "The digital vault for your film photography. Host, organise and share your developed rolls.",
  openGraph: {
    siteName: "RollVault",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Entrance animations are an enhancement, never a precondition for
            seeing the page. Framer Motion emits `initial` as inline style
            during SSR, so if the bundle fails or scripting is off, content
            would otherwise stay at opacity 0 forever. */}
        <noscript>
          <style
            dangerouslySetInnerHTML={{
              __html:
                "[data-reveal]{opacity:1!important;transform:none!important}",
            }}
          />
        </noscript>
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${sourceSerif.variable} min-h-dvh bg-surface text-text antialiased`}
      >
        {/* Opacity is driven by --grain-opacity, which gallery surfaces set
            to 0. One element, no conditional render, no grain over photos. */}
        <div className="film-grain" aria-hidden />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
