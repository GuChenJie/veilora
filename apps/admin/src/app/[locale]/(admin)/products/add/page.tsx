import Products from "@/components/main/products";
import { getTranslations, setRequestLocale } from "next-intl/server";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "products" });
  return { title: `${t("newProduct")} · Veilora` };
}

export default async function Page({ params }: PageProps) {
  setRequestLocale((await params).locale);
  return <Products editorId={null} />;
}
