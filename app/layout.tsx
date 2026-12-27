import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-live", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-sans-live", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono-live", display: "swap" });

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://zoltklr39hkxxnxy06r8vwb7.129.159.224.68.sslip.io";
const TAGLINE = "One list the whole house can add to.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Kirana — shared shopping list",
  description:
    "A shared shopping list for the house. Add in two seconds, tick off in the shop, everyone sees it live.",
  manifest: "/manifest.webmanifest",
  applicationName: "Kirana",
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Kirana",
    title: "Kirana — shared shopping list",
    description: TAGLINE,
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kirana — shared shopping list",
    description: TAGLINE,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e4" },
    { media: "(prefers-color-scheme: dark)", color: "#12160f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
