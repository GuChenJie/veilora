import AccountSettings from "@/components/main/account-settings";
import { getTranslations, setRequestLocale } from "next-intl/server";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "accountSettings" });
  return { title: `${t("title")} · Veilora` };
}

export default async function Page({ params }: PageProps) {
  setRequestLocale((await params).locale);
  return <AccountSettings />;
}
