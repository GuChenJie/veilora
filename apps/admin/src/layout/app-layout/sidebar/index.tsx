"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";
import { Link, usePathname } from "@/i18n/navigation";
import { XIcon } from "@/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils";
import { useTranslations } from "next-intl";
import { navGroups } from "./data";

export default function AppSidebar() {
  const t = useTranslations("sidebar");
  const pathname = usePathname();
  const { open, isMobile, isHovered, setOpenMobile } = useSidebar();
  const showContent = open || isHovered || isMobile;

  return (
    <Sidebar side="left" collapsible="icon">
      <SidebarHeader
        className={cn(
          "flex-row items-center justify-between py-7",
          showContent ? "px-5" : "justify-center px-0",
        )}
      >
        <Link
          href="/works"
          aria-label="Veilora"
          onClick={() => setOpenMobile(false)}
          className="flex items-center gap-3 text-title-lg font-semibold tracking-tight text-gray-900 dark:text-white"
        >
          <span
            className="inline-grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500 text-xl text-white"
            aria-hidden="true"
          >
            V
          </span>
          {showContent && "Veilora"}
        </Link>
        {isMobile && (
          <Button
            aria-label={t("close")}
            variant="ghost"
            size="icon-sm"
            onClick={() => setOpenMobile(false)}
          >
            <XIcon />
          </Button>
        )}
      </SidebarHeader>
      <SidebarContent
        className={cn("custom-scrollbar", showContent ? "px-5" : "px-4")}
      >
        <nav aria-label={t("label")} className="space-y-3">
          {navGroups.map(({ key: groupKey, items }) => (
            <section key={groupKey} className="space-y-1.5">
              {showContent && (
                <p className="px-3 text-xs font-medium uppercase tracking-wide text-gray-400">
                  {t(groupKey)}
                </p>
              )}
              <ul className="space-y-1.5">
                {items.map(({ href, key, icon: Icon }) => {
                  const active =
                    pathname === href || pathname.startsWith(`${href}/`);
                  return (
                    <li key={key}>
                      <Link
                        href={href}
                        onClick={() => setOpenMobile(false)}
                        aria-label={t(key)}
                        aria-current={active ? "page" : undefined}
                        title={showContent ? undefined : t(key)}
                        className={cn(
                          "menu-item",
                          !showContent && "justify-center",
                          active ? "menu-item-active" : "menu-item-inactive",
                        )}
                      >
                        <Icon className="size-5 shrink-0" aria-hidden="true" />
                        {showContent && (
                          <span className="truncate">{t(key)}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}
