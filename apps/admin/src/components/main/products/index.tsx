"use client";

import { Button } from "@/components/ui/button";

import ComponentCard from "@/components/common/component-card";

import { useSession } from "@/context/session-context";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { PlusIcon } from "@/icons";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError, send, type ProductSummary, type Tag } from "@/api";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ProductEditor from "./product-editor";
import { categoryNames } from "./product-form";

type Brand = { id: string; displayName: string; aliases: string[] };
export type Catalog = {
  categories: [string, string | null][];
  fibers: string[];
  brands: Brand[];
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
  const [brandId, setBrandId] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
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
  async function submitBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    setBusy(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await send(
        brandId ? `/brands/${brandId}` : "/brands",
        brandId ? "PUT" : "POST",
        {
          displayName: data.get("name"),
          aliases: String(data.get("aliases") ?? "")
            .split("\n")
            .map((alias) => alias.trim())
            .filter(Boolean),
        },
      );
      await loadCatalog();
      await loadList(query);
      setBrandId("");
      form.reset();
      setStatus(t("brandSaved"));
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }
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
  const brand = catalog?.brands.find((row) => row.id === brandId);
  return (
    <>
      <PageBreadcrumb title={t("hosieryProducts")}>
        <Button
          type="button"
          variant="default"
          disabled={!catalog?.brands.length}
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
      {status && (
        <p role="status" className="success">
          {status}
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
              placeholder={t("brandAliasModelNumberOrProduct")}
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
                  {[
                    t("product"),
                    t("brand"),
                    t("primaryCategory"),
                    t("status"),
                  ].map((label) => (
                    <TableCell key={label} isHeader scope="col">
                      {label}
                    </TableCell>
                  ))}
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
                    <TableCell>{row.brand}</TableCell>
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
      <ComponentCard title={t("brandRecords")}>
        <label>
          {t("selectABrand")}
          <select
            value={brandId}
            onChange={(event) => setBrandId(event.target.value)}
          >
            <option value="">{t("addABrand")}</option>
            {catalog?.brands.map((item) => (
              <option value={item.id} key={item.id}>
                {item.displayName}
              </option>
            ))}
          </select>
        </label>
        <form key={brandId} onSubmit={submitBrand} className="stack">
          <label>
            {t("officialDisplayName")}
            <input
              name="name"
              defaultValue={brand?.displayName}
              required
              maxLength={200}
            />
          </label>
          <label>
            {t("confirmedAliasesOnePerLine")}
            <textarea
              name="aliases"
              defaultValue={brand?.aliases.join("\n")}
              rows={3}
            />
          </label>
          <div>
            <Button type="submit" variant="outline" disabled={busy}>
              {t("saveBrand")}
            </Button>
          </div>
        </form>
      </ComponentCard>
    </>
  );
}
