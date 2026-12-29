import GridShape from "@/components/common/grid-shape";
import LanguageMenu from "@/components/common/language-menu";
import ThemeToggleButton from "@/components/common/theme-toggler";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

export default async function AuthLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("auth");
  return (
    <div className="relative flex min-h-svh w-full bg-white lg:flex-row dark:bg-gray-900">
      <main className="flex w-full grow flex-col justify-center px-6 pt-24 pb-12 sm:px-12 lg:w-1/2 lg:grow-0">
        {children}
      </main>
      <aside className="relative isolate hidden w-1/2 place-items-center overflow-hidden bg-brand-950 px-12 text-center lg:grid dark:bg-white/5">
        <GridShape />
        <div className="max-w-sm space-y-4">
          <div className="inline-flex items-center gap-4 text-heading-five font-semibold tracking-tight text-white">
            <span
              className="inline-grid size-12 place-items-center rounded-xl bg-brand-500"
              aria-hidden="true"
            >
              V
            </span>
            Veilora
          </div>
          <p className="text-gray-400 dark:text-white/60">{t("workspace")}</p>
        </div>
      </aside>
      <div className="absolute inset-s-6 top-6 z-10 flex gap-2 sm:inset-s-12 lg:inset-s-auto lg:inset-e-6 lg:top-auto lg:bottom-6">
        <LanguageMenu />
        <ThemeToggleButton />
      </div>
    </div>
  );
}
