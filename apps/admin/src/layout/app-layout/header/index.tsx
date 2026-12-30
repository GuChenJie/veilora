"use client";

import ThemeToggleButton from "@/components/common/theme-toggler";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ChevronDownIcon, LogOutIcon, SettingsIcon } from "@/icons";
import { useSession } from "@/context/session-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import LanguageMenu from "@/components/common/language-menu";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

export default function AppHeader({ name }: { name: string }) {
  const t = useTranslations("header");
  const { signOut } = useSession();
  const router = useRouter();

  return (
    <header className="sticky top-0 z-40 flex min-h-18 w-full items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 md:px-6 dark:border-gray-800 dark:bg-gray-900">
      <SidebarTrigger variant="outline" size="icon-lg" />
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <ThemeToggleButton />
        <LanguageMenu />
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex min-w-0 items-center gap-2 rounded-lg p-1 text-sm font-medium text-gray-700 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-300"
            aria-label={t("account")}
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
            >
              {Array.from(name)[0]?.toUpperCase()}
            </span>
            <span className="hidden max-w-36 truncate sm:block">{name}</span>
            <ChevronDownIcon className="size-4 shrink-0" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="truncate">{name}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => router.push("/account-settings")}
              >
                <SettingsIcon />
                {t("accountSettings")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => void signOut()}
              >
                <LogOutIcon />
                {t("signOut")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
