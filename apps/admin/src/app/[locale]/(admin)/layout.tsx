import AdminLayout from "@/layout/app-layout";
import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  return <AdminLayout>{children}</AdminLayout>;
}
