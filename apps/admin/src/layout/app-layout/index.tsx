"use client";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useSession } from "@/context/session-context";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import AppHeader from "./header";
import AppSidebar from "./sidebar";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { session, notice } = useSession();
  const router = useRouter();
  const t = useTranslations("auth");

  useEffect(() => {
    if (session === null) router.replace("/signin");
  }, [router, session]);

  if (!session)
    return (
      <p role="status" className="grid min-h-svh place-content-center">
        {t("checkingSession")}
      </p>
    );

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-gray-50 dark:bg-gray-900">
        <AppHeader name={session.publicName} />
        <div className="mx-auto w-full max-w-(--breakpoint-2xl) p-4 md:p-6">
          {notice && (
            <p role="alert" className="error mb-4">
              {"message" in notice ? notice.message : t(notice.key)}
            </p>
          )}
          <div className="admin-feature">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
