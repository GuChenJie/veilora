"use client";

import { Button } from "@/components/ui/button";

import ComponentCard from "@/components/common/component-card";

import { useSession } from "@/context/session-context";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { PlusIcon } from "@/icons";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, send, workStatuses, type WorkStatus } from "@/api";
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
export default function WorksPage() {
  const { expire: onExpired } = useSession();
  const t = useTranslations("works");
  const [rows, setRows] = useState<Item[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const fail = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) onExpired();
      else setError((error as Error).message);
    },
    [onExpired],
  );
  useEffect(() => {
    if (id) return;
    setLoading(true);
    api<Item[]>("/works")
      .then(setRows)
      .catch(fail)
      .finally(() => setLoading(false));
  }, [id, fail]);
  async function create() {
    setLoading(true);
    setError("");
    try {
      const work = await send<{ id: string }>("/works", "POST");
      setId(work.id);
    } catch (error) {
      fail(error);
    } finally {
      setLoading(false);
    }
  }
  if (id)
    return (
      <WorkEditor
        key={id}
        id={id}
        onClose={() => setId(null)}
        onExpired={onExpired}
      />
    );
  const results = rows.filter((row) =>
    `${row.title} ${row.id}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <PageBreadcrumb title={t("outfitWorks")}>
        <Button
          type="button"
          variant="default"
          disabled={loading}
          onClick={create}
        >
          <PlusIcon aria-hidden="true" />
          {t("newWork")}
        </Button>
      </PageBreadcrumb>
      <ComponentCard title={t("workList")}>
        <label>
          {t("findWorks")}
          <input
            value={query}
            placeholder={t("titleOrWorkId")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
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
                        onClick={() => setId(row.id)}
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
            {query ? t("noMatchingWorks") : t("noWorksYet")}
          </p>
        )}
      </ComponentCard>
    </>
  );
}
