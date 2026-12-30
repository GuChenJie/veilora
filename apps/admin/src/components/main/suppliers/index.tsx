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
import { useRouter } from "@/i18n/navigation";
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

export default function Suppliers({ editorId }: { editorId?: string | null }) {
  const { expire: onExpired } = useSession();
  const t = useTranslations("suppliers");
  const nav = useTranslations("sidebar");
  const router = useRouter();
  const [rows, setRows] = useState<ListRow[]>([]);
  const [query, setQuery] = useState("");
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
    if (editorId === undefined) {
      void loadList().catch(fail);
      return;
    }
    if (editorId === null) {
      setForm(structuredClone(fresh));
      setError("");
      setMessage("");
      return;
    }
    setBusy(true);
    setError("");
    api<SupplierForm>(`/suppliers/${editorId}`)
      .then((value) => {
        setForm(value);
        setMessage("");
      })
      .catch((reason) => {
        if (reason instanceof ApiError && reason.status === 404)
          router.replace("/suppliers");
        else fail(reason);
      })
      .finally(() => setBusy(false));
  }, [editorId, fail, loadList, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await send<{ id: string }>(
        editorId ? `/suppliers/${editorId}` : "/suppliers",
        editorId ? "PUT" : "POST",
        form,
      );
      setForm(await api<SupplierForm>(`/suppliers/${result.id}`));
      setMessage(t("saved"));
      if (editorId === null) router.replace(`/suppliers/edit/${result.id}`);
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!editorId) return;
    setBusy(true);
    setError("");
    try {
      await send(`/suppliers/${editorId}`, "DELETE");
      setMessage(t("archivedMessage"));
      await loadList(query);
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  if (editorId !== undefined) {
    return (
      <>
        <PageBreadcrumb
          title={editorId ? t("editTitle") : t("newTitle")}
          parent={{ title: nav("suppliers"), href: "/suppliers" }}
        >
          <div className="cluster">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/suppliers")}
            >
              {t("backToList")}
            </Button>
            {editorId && (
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
      <PageBreadcrumb title={nav("suppliers")}>
        <Button type="button" onClick={() => router.push("/suppliers/add")}>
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
          className="cluster search-row"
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
                        onClick={() => router.push(`/suppliers/edit/${row.id}`)}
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
