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

// Root metadata is the homepage default. Public routes override it with
// page-specific server metadata in their route segment.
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
    "Himalayan Nexus",
    "Himalayan",
    "Auto Nexus Pokhara",
    "CFMOTO Nepal",
    "CFMOTO Pokhara",
    "CFMOTO showroom Pokhara",
    "CFMOTO dealer Nepal",
    "CFMOTO motorcycles Nepal",
    "CFMOTO bikes Pokhara",
    "CFMOTO spare parts Pokhara",
    "CFMOTO accessories Pokhara",
    "CFMOTO service center Pokhara",
    "motorcycle showroom Pokhara",
    "motorcycle dealer Pokhara",
    "motorcycle spare parts Nepal",
    "test ride CFMOTO Pokhara",
    "Gandaki Province",
    "Buddha Chowk",
    "CFMOTO 450MT",
    "CFMOTO 450NK",
    "CFMOTO 450SR",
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
    locale: "en_NP",
    title: PAGE_SEO.home.title,
    description: PAGE_SEO.home.description,
    images: [
      {
        url: "/images/og-cover.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Himalayan Auto Nexus — authorized CFMOTO showroom at Buddha Chowk, Pokhara",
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
  icon: [
    {
      url: "/android-chrome-192x192.png",
      type: "image/png",
      sizes: "192x192",
    },
    {
      url: "/favicon.ico",
      type: "image/x-icon",
    },
  ],
  apple: [
    {
      url: "/apple-touch-icon.png",
      type: "image/png",
      sizes: "180x180",
    },
  ],
  other: [
    {
      rel: "manifest",
      url: "/site.webmanifest",
    },
  ],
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
