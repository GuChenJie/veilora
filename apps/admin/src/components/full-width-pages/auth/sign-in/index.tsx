"use client";

import { useSession } from "@/context/session-context";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import SignInForm from "./form";

export default function SignIn() {
  const { session, notice } = useSession();
  const router = useRouter();
  const t = useTranslations("auth");

  useEffect(() => {
    if (session) router.replace("/works");
  }, [router, session]);

  return (
    <div className="mx-auto w-full max-w-md">
      <p className="mb-4 text-sm font-medium text-brand-600 lg:hidden dark:text-brand-400">
        Veilora
      </p>
      <h1 className="mb-2 text-heading-five font-semibold tracking-tight text-gray-800 sm:text-heading-four dark:text-white/90">
        {t("title")}
      </h1>
      <p className="mb-7 text-sm text-gray-500 dark:text-gray-400">
        {t("description")}
      </p>
      {notice && (
        <p role="alert" className="error mb-4">
          {"message" in notice ? notice.message : t(notice.key)}
        </p>
      )}
      {session === null ? (
        <SignInForm />
      ) : (
        <p role="status">{t("checkingSession")}</p>
      )}
    </div>
  );
}
