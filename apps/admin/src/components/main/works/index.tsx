"use client";

import { Button } from "@/components/ui/button";

import ComponentCard from "@/components/common/component-card";

import { useSession } from "@/context/session-context";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { PlusIcon } from "@/icons";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, workStatuses, type WorkStatus } from "@/api";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import WorkEditor from "./work-editor";

type Item = {
  id: string;
  title: string;
  status: WorkStatus;
  detailViews: number;
  recommendationClicks: number;
};
export default function WorksPage({ editorId }: { editorId?: string }) {
  const { expire: onExpired } = useSession();
  const t = useTranslations("works");
  const router = useRouter();
  const [rows, setRows] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const fail = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) onExpired();
      else setError((error as Error).message);
    },
    [onExpired],
  );
  useEffect(() => {
    if (editorId) return;
    setLoading(true);
    api<Item[]>("/works")
      .then(setRows)
      .catch(fail)
      .finally(() => setLoading(false));
  }, [editorId, fail]);
  if (editorId)
    return (
      <WorkEditor
        key={editorId}
        id={editorId}
        onClose={() => router.push("/works")}
        onMissing={() => router.replace("/works")}
        onExpired={onExpired}
      />
    );
  const results = rows.filter((row) =>
    `${row.title} ${row.id}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <PageBreadcrumb title={t("outfitWorks")}>
        <Button
          type="button"
          variant="default"
          disabled={loading}
          onClick={() => router.push("/works/add")}
        >
          <PlusIcon aria-hidden="true" />
          {t("newWork")}
        </Button>
      </PageBreadcrumb>
      <ComponentCard title={t("workList")}>
        <form
          className="cluster search-row"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(query);
          }}
        >
          <label className="min-w-60 flex-1">
            {t("findWorks")}
            <input
              value={query}
              placeholder={t("titleOrWorkId")}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <Button type="submit" variant="outline">
            {t("searchAction")}
          </Button>
        </form>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {loading ? (
          <p>{t("loadingWorks")}</p>
        ) : results.length > 0 ? (
          <div className="table-wrap">
            <Table className="work-list">
              <TableHeader>
                <TableRow>
                  {[
                    t("workTitle"),
                    t("status"),
                    t("detailViews"),
                    t("recommendationClicks"),
                  ].map((label) => (
                    <TableCell key={label} isHeader scope="col">
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Button
                        type="button"
                        variant="link"
                        onClick={() => router.push(`/works/edit/${row.id}`)}
                      >
                        {row.title || t("untitledWork")}
                      </Button>
                    </TableCell>
                    <TableCell>{t(workStatuses[row.status])}</TableCell>
                    <TableCell>{row.detailViews}</TableCell>
                    <TableCell>{row.recommendationClicks}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="muted">
            {search ? t("noMatchingWorks") : t("noWorksYet")}
          </p>
        )}
      </ComponentCard>
    </>
  );
}
