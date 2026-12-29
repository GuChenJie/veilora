import { TooltipProvider } from "@/components/ui/tooltip";
import SessionProvider from "@/context/session-context";
import { ThemeProvider } from "@/context/theme-context";
import { isRtl } from "@/i18n/languages";
import { routing } from "@/i18n/routing";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../globals.css";

const outfit = localFont({
  src: "../fonts/outfit.ttf",
  weight: "100 900",
  variable: "--outfit",
});

export const metadata: Metadata = { robots: { index: false, follow: false } };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const direction = isRtl(locale) ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={direction} className={outfit.variable}>
      <body className="isolate text-gray-700 dark:bg-gray-900 dark:text-gray-300">
        <NextIntlClientProvider>
          <ThemeProvider>
            <DirectionProvider direction={direction}>
              <TooltipProvider>
                <SessionProvider>{children}</SessionProvider>
              </TooltipProvider>
            </DirectionProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
