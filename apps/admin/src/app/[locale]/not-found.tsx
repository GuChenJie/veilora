import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="grid min-h-svh place-content-center gap-4 px-6 text-center">
      <span
        aria-hidden="true"
        className="text-heading-one font-semibold text-brand-500"
      >
        404
      </span>
      <h1 className="text-title-lg font-semibold text-gray-900 dark:text-white">
        {t("title")}
      </h1>
      <Link className={buttonVariants({ variant: "outline" })} href="/">
        {t("back")}
      </Link>
    </main>
  );
}
