import SignIn from "@/components/full-width-pages/auth/sign-in";
import { getTranslations, setRequestLocale } from "next-intl/server";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps) {
  const t = await getTranslations({
    locale: (await params).locale,
    namespace: "auth",
  });
  return { title: `${t("title")} · Veilora` };
}

export default async function Page({ params }: PageProps) {
  setRequestLocale((await params).locale);
  return <SignIn />;
}
