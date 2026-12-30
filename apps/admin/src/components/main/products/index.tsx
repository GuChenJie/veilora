"use client";

import { Button } from "@/components/ui/button";

import ComponentCard from "@/components/common/component-card";

import { useSession } from "@/context/session-context";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { PlusIcon } from "@/icons";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type ProductSummary, type Tag } from "@/api";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ProductEditor from "./product-editor";
import { categoryNames } from "./product-form";

export type Catalog = {
  categories: [string, string | null][];
  fibers: string[];
};
type ListRow = ProductSummary & { category: string };
export default function ProductsPage({
  editorId,
}: {
  editorId?: string | null;
}) {
  const { expire: onExpired } = useSession();
  const t = useTranslations("products");
  const router = useRouter();
  const [rows, setRows] = useState<ListRow[]>([]);
  const [catalog, setCatalog] = useState<Catalog>();
  const [tags, setTags] = useState<Tag[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const fail = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) onExpired();
      else setError((error as Error).message);
    },
    [onExpired],
  );
  const loadCatalog = useCallback(
    () => api<Catalog>("/catalog").then(setCatalog),
    [],
  );
  const loadList = useCallback(
    (search: string) =>
      api<ListRow[]>(`/products?q=${encodeURIComponent(search)}`).then(setRows),
    [],
  );
  useEffect(() => {
    void loadCatalog().catch(fail);
    api<Tag[]>("/api/public/tags").then(setTags).catch(fail);
  }, [fail, loadCatalog]);
  useEffect(() => {
    if (editorId === undefined) void loadList("").catch(fail);
  }, [editorId, fail, loadList]);
  if (editorId !== undefined && catalog)
    return (
      <ProductEditor
        key={editorId ?? "new"}
        id={editorId}
        catalog={catalog}
        tags={tags.filter((tag) => tag.group === "occasion")}
        onClose={() => router.push("/products")}
        onMissing={() => router.replace("/products")}
        onSaved={(id) => router.replace(`/products/edit/${id}`)}
        onExpired={onExpired}
      />
    );
  return (
    <>
      <PageBreadcrumb title={t("productsTitle")}>
        <Button
          type="button"
          variant="default"
          onClick={() => router.push("/products/add")}
        >
          <PlusIcon aria-hidden="true" />
          {t("newProduct")}
        </Button>
      </PageBreadcrumb>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <ComponentCard title={t("productList")}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            void loadList(query).catch(fail);
          }}
          className="cluster search-row"
        >
          <label>
            {t("findProducts")}
            <input
              placeholder={t("modelNumberOrProduct")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <Button type="submit" variant="outline">
            {t("search")}
          </Button>
        </form>
        {rows.length ? (
          <div className="table-wrap">
            <Table className="product-list">
              <TableHeader>
                <TableRow>
                  {[t("product"), t("primaryCategory"), t("status")].map(
                    (label) => (
                      <TableCell key={label} isHeader scope="col">
                        {label}
                      </TableCell>
                    ),
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Button
                        type="button"
                        variant="link"
                        onClick={() => router.push(`/products/edit/${row.id}`)}
                      >
                        {row.modelNumber}
                        {row.name ? ` · ${row.name}` : ""}
                      </Button>
                    </TableCell>
                    <TableCell>
                      {categoryNames[row.category]
                        ? t(categoryNames[row.category])
                        : row.category}
                    </TableCell>
                    <TableCell>
                      {row.archivedAt ? t("archived") : t("active")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="muted">{t("noMatchingProducts")}</p>
        )}
      </ComponentCard>
    </>
  );
}
