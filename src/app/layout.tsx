import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { LangProvider } from "@/components/LangProvider";
import { getI18n } from "@/lib/i18n-server";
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

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: {
      default: t("SalonFlow — Platformë rezervimesh për sallone", "SalonFlow — Salon Booking & Business Platform"),
      template: "%s · SalonFlow",
    },
    description: t(
      "SalonFlow është një platformë e personalizueshme rezervimesh për sallone thonjsh, parukeri dhe studio bukurie: faqe moderne për klientët, disponueshmëri në kohë reale dhe një panel privat administrimi.",
      "SalonFlow is a customizable booking platform for nail salons, hair salons and beauty studios: a polished customer website, real-time availability and a private admin dashboard.",
    ),
    applicationName: "SalonFlow",
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  themeColor: "#5b4636",
  colorScheme: "light",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { lang } = await getI18n();
  return (
    <html lang={lang} className={`${cormorant.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
