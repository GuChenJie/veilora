import Suppliers from "@/components/main/suppliers";
import { getTranslations, setRequestLocale } from "next-intl/server";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "suppliers" });
  return { title: `${t("newTitle")} · Veilora` };
}

export default async function Page({ params }: PageProps) {
  setRequestLocale((await params).locale);
  return <Suppliers editorId={null} />;
}
