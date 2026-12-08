import type { MetadataRoute } from "next";
import { getSitemap, siteOrigin } from "./site";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    { url: new URL("/", siteOrigin).href },
    ...(await getSitemap()).map((work) => ({
      url: new URL(`/works/${work.id}`, siteOrigin).href,
    })),
  ];
}
