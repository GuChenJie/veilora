"use client";

import ComponentCard from "@/components/common/component-card";
import ConfirmDialog, {
  type Confirmation,
} from "@/components/common/confirm-dialog";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiError, send } from "@/api";
import { useSession } from "@/context/session-context";
import { PlusIcon } from "@/icons";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Kind =
  | "factory"
  | "factory_and_trade"
  | "ecommerce_company"
  | "trading_company"
  | "brand_owner"
  | "distributor"
  | "wholesaler"
  | "agent"
  | "individual_business"
  | "other";
type LegalEntityType =
  | "limited_company"
  | "joint_stock_company"
  | "sole_proprietorship"
  | "partnership"
  | "individual_business"
  | "branch"
  | "natural_person"
  | "other";
type ProductOption = {
  id: string;
  brand: string;
  modelNumber: string;
  displayName: string | null;
};
type ProductLink = {
  productId: string;
  supplierSku: string | null;
  sourceUrl: string | null;
  minOrderQuantity: number | null;
  quotePrice: number | null;
  currency: string | null;
  leadTimeDays: number | null;
  isPrimary: boolean;
  notes: string | null;
};
type SupplierForm = {
  name: string;
  kind: Kind;
  legalEntityType: LegalEntityType | null;
  notes: string | null;
  products: ProductLink[];
};
type ListRow = Pick<SupplierForm, "name" | "kind"> & {
  id: string;
  archivedAt: string | null;
  productCount: number;
};

const kindKeys: Record<Kind, string> = {
  factory: "factory",
  factory_and_trade: "factoryAndTrade",
  ecommerce_company: "ecommerceCompany",
  trading_company: "tradingCompany",
  brand_owner: "brandOwner",
  distributor: "distributor",
  wholesaler: "wholesaler",
  agent: "agent",
  individual_business: "individualBusiness",
  other: "other",
};
const legalEntityKeys: Record<LegalEntityType, string> = {
  limited_company: "limitedCompany",
  joint_stock_company: "jointStockCompany",
  sole_proprietorship: "soleProprietorship",
  partnership: "partnership",
  individual_business: "individualBusiness",
  branch: "branch",
  natural_person: "naturalPerson",
  other: "other",
};
const fresh: SupplierForm = {
  name: "",
  kind: "factory",
  legalEntityType: null,
  notes: null,
  products: [],
};
const text = (value: string) => value.trim() || null;
const number = (value: string) => (value === "" ? null : Number(value));

export default function Suppliers() {
  const { expire: onExpired } = useSession();
  const t = useTranslations("suppliers");
  const [rows, setRows] = useState<ListRow[]>([]);
  const [productOptions, setProductOptions] = useState<ProductOption[]>([]);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null | undefined>();
  const [form, setForm] = useState<SupplierForm>(fresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const fail = useCallback(
    (reason: unknown) => {
      if (reason instanceof ApiError && reason.status === 401) onExpired();
      else setError((reason as Error).message);
    },
    [onExpired],
  );
  const loadList = useCallback((search = "") => {
    return api<ListRow[]>(`/suppliers?q=${encodeURIComponent(search)}`).then(
      setRows,
    );
  }, []);
  useEffect(() => {
    void loadList().catch(fail);
    api<ProductOption[]>("/suppliers/product-options")
      .then(setProductOptions)
      .catch(fail);
  }, [fail, loadList]);

  async function edit(id: string) {
    setBusy(true);
    setError("");
    try {
      setForm(await api<SupplierForm>(`/suppliers/${id}`));
      setEditingId(id);
      setMessage("");
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }
  function create() {
    setForm(structuredClone(fresh));
    setEditingId(null);
    setError("");
    setMessage("");
  }
  function updateProduct(index: number, patch: Partial<ProductLink>) {
    setForm((current) => ({
      ...current,
      products: current.products.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    }));
  }
  function markPrimary(index: number, checked: boolean) {
    setForm((current) => ({
      ...current,
      products: current.products.map((item, i) => ({
        ...item,
        isPrimary: checked ? i === index : i === index ? false : item.isPrimary,
      })),
    }));
  }
  function addProduct() {
    const product = productOptions.find(
      (option) => !form.products.some((item) => item.productId === option.id),
    );
    if (!product) return;
    setForm((current) => ({
      ...current,
      products: [
        ...current.products,
        {
          productId: product.id,
          supplierSku: null,
          sourceUrl: null,
          minOrderQuantity: null,
          quotePrice: null,
          currency: "CNY",
          leadTimeDays: null,
          isPrimary: false,
          notes: null,
        },
      ],
    }));
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await send<{ id: string }>(
        editingId ? `/suppliers/${editingId}` : "/suppliers",
        editingId ? "PUT" : "POST",
        form,
      );
      setEditingId(result.id);
      setForm(await api<SupplierForm>(`/suppliers/${result.id}`));
      setMessage(t("saved"));
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!editingId) return;
    setBusy(true);
    setError("");
    try {
      await send(`/suppliers/${editingId}`, "DELETE");
      setMessage(t("archivedMessage"));
      await loadList(query);
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  if (editingId !== undefined) {
    return (
      <>
        <PageBreadcrumb title={editingId ? t("editTitle") : t("newTitle")}>
          <div className="cluster">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingId(undefined)}
            >
              {t("backToList")}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() =>
                  setConfirmation({
                    title: t("archiveTitle"),
                    description: t("archiveDescription"),
                    action: () => void archive(),
                  })
                }
              >
                {t("archive")}
              </Button>
            )}
            <Button type="submit" form="supplier-form" disabled={busy}>
              {t("save")}
            </Button>
          </div>
        </PageBreadcrumb>
        <form id="supplier-form" className="stack" onSubmit={submit}>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="success" role="status">
              {message}
            </p>
          )}
          <ComponentCard title={t("basicInfo")}>
            <div className="form-grid">
              <label>
                {t("name")}
                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                />
              </label>
              <label>
                {t("kind")}
                <select
                  value={form.kind}
                  onChange={(event) =>
                    setForm({ ...form, kind: event.target.value as Kind })
                  }
                >
                  {Object.entries(kindKeys).map(([value, key]) => (
                    <option key={value} value={value}>
                      {t(key)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("legalEntityType")}
                <select
                  value={form.legalEntityType ?? ""}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      legalEntityType: (event.target.value ||
                        null) as LegalEntityType | null,
                    })
                  }
                >
                  <option value="">{t("notSpecified")}</option>
                  {Object.entries(legalEntityKeys).map(([value, key]) => (
                    <option key={value} value={value}>
                      {t(key)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </ComponentCard>
          <ComponentCard
            title={
              <div className="flex items-center justify-between gap-3">
                <span>{t("linkedProducts")}</span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!productOptions.length}
                  onClick={addProduct}
                >
                  <PlusIcon aria-hidden="true" />
                  {t("addProduct")}
                </Button>
              </div>
            }
          >
            <p className="muted">{t("linkedProductsDescription")}</p>
            {form.products.map((link, index) => (
              <div className="subform" key={`${link.productId}-${index}`}>
                <label>
                  {t("product")}
                  <select
                    value={link.productId}
                    onChange={(event) =>
                      updateProduct(index, { productId: event.target.value })
                    }
                  >
                    {productOptions.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.brand} · {product.modelNumber}
                        {product.displayName ? ` · ${product.displayName}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="form-grid">
                  <label>
                    {t("supplierSku")}
                    <input
                      value={link.supplierSku ?? ""}
                      onChange={(event) =>
                        updateProduct(index, {
                          supplierSku: text(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    {t("minimumOrderQuantity")}
                    <input
                      type="number"
                      min="0"
                      value={link.minOrderQuantity ?? ""}
                      onChange={(event) =>
                        updateProduct(index, {
                          minOrderQuantity: number(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    {t("quotePrice")}
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={link.quotePrice ?? ""}
                      onChange={(event) =>
                        updateProduct(index, {
                          quotePrice: number(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    {t("currency")}
                    <input
                      value={link.currency ?? ""}
                      onChange={(event) =>
                        updateProduct(index, {
                          currency:
                            text(event.target.value)?.toUpperCase() ?? null,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t("leadTimeDays")}
                    <input
                      type="number"
                      min="0"
                      value={link.leadTimeDays ?? ""}
                      onChange={(event) =>
                        updateProduct(index, {
                          leadTimeDays: number(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="sm:col-span-2">
                    {t("sourceUrl")}
                    <input
                      type="url"
                      value={link.sourceUrl ?? ""}
                      onChange={(event) =>
                        updateProduct(index, {
                          sourceUrl: text(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="sm:col-span-2">
                    {t("linkNotes")}
                    <textarea
                      rows={2}
                      value={link.notes ?? ""}
                      onChange={(event) =>
                        updateProduct(index, {
                          notes: text(event.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                <div className="cluster">
                  <label className="flex! flex-row! items-center! gap-2!">
                    <input
                      type="checkbox"
                      checked={link.isPrimary}
                      onChange={(event) =>
                        markPrimary(index, event.target.checked)
                      }
                    />
                    {t("primarySupplier")}
                  </label>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        products: current.products.filter(
                          (_, i) => i !== index,
                        ),
                      }))
                    }
                  >
                    {t("removeLink")}
                  </Button>
                </div>
              </div>
            ))}
            {!form.products.length && (
              <p className="muted">{t("noLinkedProducts")}</p>
            )}
          </ComponentCard>
          <ComponentCard title={t("internalNotes")}>
            <textarea
              rows={4}
              value={form.notes ?? ""}
              onChange={(event) =>
                setForm({ ...form, notes: text(event.target.value) })
              }
            />
          </ComponentCard>
        </form>
        <ConfirmDialog
          request={confirmation}
          dismiss={() => setConfirmation(null)}
        />
      </>
    );
  }

  return (
    <>
      <PageBreadcrumb title={t("title")}>
        <Button type="button" onClick={create}>
          <PlusIcon aria-hidden="true" />
          {t("newSupplier")}
        </Button>
      </PageBreadcrumb>
      {error && (
        <p className="error mb-4" role="alert">
          {error}
        </p>
      )}
      <ComponentCard title={t("listTitle")}>
        <form
          className="cluster"
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            void loadList(query).catch(fail);
          }}
        >
          <label className="min-w-60 flex-1">
            {t("search")}
            <input
              placeholder={t("namePlaceholder")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <Button type="submit" variant="outline">
            {t("searchAction")}
          </Button>
        </form>
        {rows.length ? (
          <div className="min-w-0 overflow-x-auto">
            <Table className="min-w-160">
              <TableHeader>
                <TableRow>
                  {["supplier", "kind", "productCount", "status"].map((key) => (
                    <TableCell key={key} isHeader>
                      {t(key)}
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
                        disabled={busy}
                        onClick={() => void edit(row.id)}
                      >
                        {row.name}
                      </Button>
                    </TableCell>
                    <TableCell>{t(kindKeys[row.kind])}</TableCell>
                    <TableCell>{row.productCount}</TableCell>
                    <TableCell>
                      <span className="badge">
                        {row.archivedAt ? t("archived") : t("active")}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="muted">{t("noMatching")}</p>
        )}
      </ComponentCard>
    </>
  );
}
