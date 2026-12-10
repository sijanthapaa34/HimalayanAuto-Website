import type { Metadata, Viewport } from "next";
import { Inter, IBM_Plex_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { PAGE_SEO, SITE_URL } from "@/lib/seo";
import { SHOWROOM } from "@/lib/site-identity";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const plexSerif = IBM_Plex_Serif({
  variable: "--font-plex-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

// Full site metadata — server-rendered into the initial HTML so search
// engines see it without executing JavaScript. The public site is a
// single-URL application shell (all views render at "/"), so the canonical
// URL is the site root and the home copy is the default for every view.
// Social images live in public/images/ (see SEO_IMPLEMENTATION_REPORT.txt).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: PAGE_SEO.home.title,
    template: `%s — ${SHOWROOM.name}`,
  },
  description: PAGE_SEO.home.description,
  keywords: [
    "Himalayan Auto Nexus",
    "Himalayan Auto",
    "CFMoto",
    "CFMoto dealership Pokhara",
    "CFMoto Nepal",
    "motorcycle showroom Pokhara",
    "motorcycle accessories Pokhara",
    "motorcycle spare parts Pokhara",
    "Gandaki Province",
    "Buddha Chowk",
    "450MT",
    "450NK",
    "450SR",
  ],
  applicationName: SHOWROOM.name,
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SHOWROOM.name,
    locale: "en_US",
    title: PAGE_SEO.home.title,
    description: PAGE_SEO.home.description,
    images: [
      {
        url: "/images/og-cover.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "CFMoto motorcycle at the Himalayan Auto Nexus showroom in Pokhara",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_SEO.home.title,
    description: PAGE_SEO.home.description,
    images: ["/images/og-cover.jpg"],
  },
  icons: {
    icon: [{ url: "/images/icon-mark.svg", type: "image/svg+xml" }],
    apple: [{ url: "/images/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#1a1b1c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${plexSerif.variable} ${jetbrainsMono.variable} antialiased bg-background text-foreground font-sans`}
      >
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
