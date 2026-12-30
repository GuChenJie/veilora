"use client";

import { ApiError, send } from "@/api";
import { useSession } from "@/context/session-context";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

export default function Page() {
  const { expire: onExpired } = useSession();
  const router = useRouter();
  const t = useTranslations("works");
  const nav = useTranslations("sidebar");
  const started = useRef(false);
  const [error, setError] = useState("");
  const create = useCallback(async () => {
    try {
      const work = await send<{ id: string }>("/works", "POST");
      router.replace(`/works/edit/${work.id}`);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) onExpired();
      else setError((reason as Error).message);
    }
  }, [onExpired, router]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void create();
  }, [create]);
  return (
    <>
      <PageBreadcrumb
        title={t("newWork")}
        parent={{ title: nav("works"), href: "/works" }}
      />
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : (
        <p>{t("creatingWork")}</p>
      )}
    </>
  );
}
