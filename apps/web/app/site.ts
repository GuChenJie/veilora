import { cache } from "react";
import { cookies, headers } from "next/headers";

export const siteOrigin = process.env.SITE_ORIGIN ?? "http://localhost:45170";
export type Language = "zh-CN" | "en";
export type Card = {
  id: string;
  title: string;
  alt: string | null;
  thumbnail: string;
  width: number;
  height: number;
};
export type Tag = {
  id: string;
  code: string;
  labels: Partial<Record<Language, string>>;
};
export type Product = {
  id: string;
  brand: string | null;
  modelNumber: string;
  name: string | null;
  category: string;
  gloss: string | null;
  description: Record<string, unknown>;
  design: Record<string, unknown> | null;
  gusset: Record<string, unknown>;
  fibers: { code: string; percent: number | null }[];
  variants: {
    id: string;
    color: string | null;
    brandColorCode: string | null;
    size: string | null;
    gloss: string | null;
    gusset: Record<string, unknown>;
    ranges: Record<string, number | null>[];
  }[];
};
export type Work = {
  id: string;
  title: string;
  body: string | null;
  publisher: string;
  hasAi: boolean;
  tags: Omit<Tag, "code">[];
  products: Product[];
  images: {
    id: string;
    regular: string;
    large: string;
    alt: string | null;
    width: number;
    height: number;
    products: {
      productId: string;
      purpose: "worn" | "ai_reference";
      variantId: string | null;
    }[];
  }[];
  recommendations: Card[];
};

export const copy = {
  "zh-CN": {
    browse: "穿搭图集",
    categories: "浏览分类",
    all: "全部",
    filter: "筛选条件",
    clear: "清除筛选",
    empty: "这里还没有公开作品。",
    previous: "上一页",
    next: "下一页",
    page: "第 {page} 页",
    home: "返回图集",
    by: "发布者",
    ai: "含 AI 生成图",
    similar: "相似穿搭",
    products: "丝袜档案",
    close: "关闭大图",
    zoom: "查看大图",
    missing: "找不到这套穿搭",
    missingHint: "该作品可能尚未公开或已暂停发布。",
    worn: "实拍穿着",
    ai_reference: "AI 生成参考",
    language: "界面语言",
  },
  en: {
    browse: "Outfit gallery",
    categories: "Browse by category",
    all: "All outfits",
    filter: "Filtered by",
    clear: "Clear filter",
    empty: "There are no published outfits here yet.",
    previous: "Previous",
    next: "Next",
    page: "Page {page}",
    home: "Back to gallery",
    by: "Published by",
    ai: "Contains AI-generated images",
    similar: "Similar outfits",
    products: "Hosiery details",
    close: "Close image",
    zoom: "View larger image",
    missing: "Outfit not found",
    missingHint: "This outfit may be unpublished or paused.",
    worn: "Worn in photo",
    ai_reference: "AI generation reference",
    language: "Interface language",
  },
} as const;

export const getLanguage = cache(async (): Promise<Language> => {
  const preferred = (await cookies()).get("veilora_language")?.value;
  if (preferred === "en" || preferred === "zh-CN") return preferred;
  const requested = ((await headers()).get("accept-language") ?? "")
    .split(",")
    .map((part) => {
      const [language, quality] = part.trim().toLowerCase().split(";");
      return {
        language,
        quality: quality ? Number(quality.trim().replace(/^q=/, "")) : 1,
      };
    })
    .filter((item) => item.quality > 0)
    .sort((a, b) => b.quality - a.quality);
  for (const { language } of requested) {
    if (language === "en" || language.startsWith("en-")) return "en";
    if (language === "zh" || /^zh-(hans|cn|sg)(-|$)/.test(language))
      return "zh-CN";
  }
  return "en";
});

async function api<T>(path: string, missingOk = false): Promise<T> {
  const response = await fetch(
    `${process.env.API_INTERNAL_ORIGIN ?? "http://127.0.0.1:45171"}/api/public/${path}`,
    { cache: "no-store" },
  );
  if (missingOk && response.status === 404) return null as T;
  if (!response.ok)
    throw new Error(`Public API responded with ${response.status}`);
  return response.json() as Promise<T>;
}
export const getWork = cache((id: string) =>
  api<Work | null>(`works/${encodeURIComponent(id)}`, true),
);
export const getTags = cache(() => api<Tag[]>("tags"));
export const getSitemap = () => api<{ id: string }[]>("sitemap");
export function listingUrl(page = 1, tag?: string) {
  const query = new URLSearchParams();
  if (tag) query.set("tag", tag);
  if (page > 1) query.set("page", String(page));
  return query.size ? `/?${query}` : "/";
}
export const getListing = (page: number, tag?: string) =>
  api<{ items: Card[]; pageCount: number }>(
    `works${listingUrl(page, tag).slice(1)}`,
  );
