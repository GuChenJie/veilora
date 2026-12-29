import type { Locale } from "./routing";

export const languages = {
  "zh-CN": { name: "简体中文", dir: "ltr" },
  en: { name: "English", dir: "ltr" },
} satisfies Record<Locale, { name: string; dir: "rtl" | "ltr" }>;

const directions: Record<Locale, { dir: string }> = languages;

export function isRtl(locale: Locale) {
  return directions[locale].dir === "rtl";
}
