import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
  style: ["italic", "normal"],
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
