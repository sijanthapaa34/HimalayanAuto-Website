import type { Metadata } from "next";
import { Inter, IBM_Plex_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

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

export const metadata: Metadata = {
  title: "Himalayan Auto Nexus — Authorized CFMoto Showroom · Buddha Chowk",
  description:
    "Himalayan Auto Nexus is the authorized CFMoto showroom at Buddha Chowk-10, Pokhara. Explore new motorcycles, genuine accessories and spare parts, book a test ride, or contact our team.",
  keywords: ["Himalayan Auto Nexus", "CFMoto", "Pokhara", "motorcycle", "Nepal", "450MT", "showroom", "Buddha Chowk"],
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
