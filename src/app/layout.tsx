import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SalonFlow — Salon Booking & Business Platform",
    template: "%s · SalonFlow",
  },
  description:
    "SalonFlow is a customizable booking platform for nail salons, hair salons and beauty studios: a polished customer website, real-time availability and a private admin dashboard.",
  applicationName: "SalonFlow",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#5b4636",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
