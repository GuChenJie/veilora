"use client";

import { Link } from "@/i18n/navigation";
import { ChevronRightIcon } from "@/icons";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export default function PageBreadcrumb({
  title,
  parent,
  children,
}: {
  title: string;
  parent?: { title: string; href: string };
  children?: ReactNode;
}) {
  const t = useTranslations("common");
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1">
        <nav aria-label={t("breadcrumb")}>
          <ol className="flex items-center gap-1.5 text-sm">
            <li>
              <Link
                href="/"
                className="text-gray-500 hover:text-brand-600 dark:text-gray-400 dark:hover:text-brand-400"
              >
                {t("home")}
              </Link>
            </li>
            {parent && (
              <>
                <li aria-hidden="true">
                  <ChevronRightIcon className="size-4 text-gray-400 rtl:rotate-180" />
                </li>
                <li>
                  <Link
                    href={parent.href}
                    className="text-gray-500 hover:text-brand-600 dark:text-gray-400 dark:hover:text-brand-400"
                  >
                    {parent.title}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true">
              <ChevronRightIcon className="size-4 text-gray-400 rtl:rotate-180" />
            </li>
            <li
              aria-current="page"
              className="text-gray-700 dark:text-gray-300"
            >
              {title}
            </li>
          </ol>
        </nav>
        <h1 className="text-heading-six font-semibold tracking-tight text-gray-800 dark:text-white/90">
          {title}
        </h1>
      </div>
      {children}
    </div>
  );
}
