import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError, send } from "../api";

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

const kindLabels: Record<Kind, string> = {
  factory: "工厂",
  factory_and_trade: "工贸一体",
  ecommerce_company: "电子商务公司",
  trading_company: "贸易公司",
  brand_owner: "品牌方/品牌商",
  distributor: "经销商",
  wholesaler: "批发商",
  agent: "代理商",
  individual_business: "个体经营者",
  other: "其他",
};
const legalEntityTypeLabels: Record<LegalEntityType, string> = {
  limited_company: "有限责任公司",
  joint_stock_company: "股份有限公司",
  sole_proprietorship: "个人独资企业",
  partnership: "合伙企业",
  individual_business: "个体工商户",
  branch: "分公司",
  natural_person: "自然人",
  other: "其他",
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

export function SuppliersPage({ onExpired }: { onExpired: () => void }) {
  const [rows, setRows] = useState<ListRow[]>([]);
  const [productOptions, setProductOptions] = useState<ProductOption[]>([]);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null | undefined>();
  const [form, setForm] = useState<SupplierForm>(fresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fail = useCallback(
    (reason: unknown) => {
      if (reason instanceof ApiError && reason.status === 401) onExpired();
      else setError((reason as Error).message);
    },
    [onExpired],
  );
  const loadList = useCallback(
    () =>
      api<ListRow[]>(`/suppliers?q=${encodeURIComponent(query)}`).then(setRows),
    [query],
  );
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
      setMessage("供应商已保存。");
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!editingId || !window.confirm("确定归档此供应商？商品关联会保留。"))
      return;
    setBusy(true);
    try {
      await send(`/suppliers/${editingId}`, "DELETE");
      setMessage("供应商已归档。");
      await loadList();
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  if (editingId !== undefined) {
    return (
      <form className="stack supplier-editor" onSubmit={submit}>
        <div className="heading">
          <div>
            <h1>{editingId ? "编辑供应商" : "新建供应商"}</h1>
            <p className="muted">
              供应商统一表示上游主体，用类型标记工厂、电商公司、贸易商等渠道。
            </p>
          </div>
          <div className="cluster">
            <button type="button" onClick={() => setEditingId(undefined)}>
              返回列表
            </button>
            {editingId && (
              <button
                type="button"
                className="danger"
                onClick={archive}
                disabled={busy}
              >
                归档
              </button>
            )}
            <button className="primary" disabled={busy}>
              保存
            </button>
          </div>
        </div>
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

        <section className="panel">
          <h2>供应商基础信息</h2>
          <div className="grid supplier-grid">
            <label>
              名称
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              供应商类型
              <select
                value={form.kind}
                onChange={(e) =>
                  setForm({ ...form, kind: e.target.value as Kind })
                }
              >
                {Object.entries(kindLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              法律主体类型
              <select
                value={form.legalEntityType ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    legalEntityType: (e.target.value ||
                      null) as LegalEntityType | null,
                  })
                }
              >
                <option value="">未填写</option>
                {Object.entries(legalEntityTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="panel">
          <div className="heading">
            <div>
              <h2>关联商品</h2>
              <p className="muted">采购条件保存在商品与供应商的关联记录上。</p>
            </div>
            <button
              type="button"
              disabled={!productOptions.length}
              onClick={addProduct}
            >
              添加商品
            </button>
          </div>
          {form.products.map((link, index) => (
            <div className="subform" key={`${link.productId}-${index}`}>
              <label>
                商品
                <select
                  value={link.productId}
                  onChange={(e) =>
                    updateProduct(index, { productId: e.target.value })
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
              <div className="grid supplier-grid">
                <label>
                  供应商货号
                  <input
                    value={link.supplierSku ?? ""}
                    onChange={(e) =>
                      updateProduct(index, {
                        supplierSku: text(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  MOQ
                  <input
                    type="number"
                    min="0"
                    value={link.minOrderQuantity ?? ""}
                    onChange={(e) =>
                      updateProduct(index, {
                        minOrderQuantity: number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  报价
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={link.quotePrice ?? ""}
                    onChange={(e) =>
                      updateProduct(index, {
                        quotePrice: number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  币种
                  <input
                    value={link.currency ?? ""}
                    onChange={(e) =>
                      updateProduct(index, {
                        currency: text(e.target.value)?.toUpperCase() ?? null,
                      })
                    }
                  />
                </label>
                <label>
                  交期（天）
                  <input
                    type="number"
                    min="0"
                    value={link.leadTimeDays ?? ""}
                    onChange={(e) =>
                      updateProduct(index, {
                        leadTimeDays: number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="span-2">
                  商品来源链接
                  <input
                    type="url"
                    value={link.sourceUrl ?? ""}
                    onChange={(e) =>
                      updateProduct(index, { sourceUrl: text(e.target.value) })
                    }
                  />
                </label>
              </div>
              <div className="cluster">
                <label className="inline-check">
                  <input
                    type="checkbox"
                    checked={link.isPrimary}
                    onChange={(e) => markPrimary(index, e.target.checked)}
                  />
                  该商品的主要供应商
                </label>
                <button
                  type="button"
                  className="danger"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      products: current.products.filter((_, i) => i !== index),
                    }))
                  }
                >
                  移除关联
                </button>
              </div>
            </div>
          ))}
          {!form.products.length && <p className="muted">尚未关联商品。</p>}
        </section>

        <section className="panel">
          <h2>内部备注</h2>
          <textarea
            rows={4}
            value={form.notes ?? ""}
            onChange={(e) => setForm({ ...form, notes: text(e.target.value) })}
          />
        </section>
      </form>
    );
  }

  return (
    <>
      <div className="heading">
        <div>
          <h1>丝袜供应商</h1>
          <p className="muted">管理上游主体与采购商品关系。</p>
        </div>
        <button className="primary" onClick={create}>
          新建供应商
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="panel">
        <form
          className="cluster"
          onSubmit={(e) => {
            e.preventDefault();
            void loadList().catch(fail);
          }}
        >
          <label>
            查找供应商
            <input
              placeholder="供应商名称"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button>查找</button>
        </form>
        {rows.length ? (
          <div className="table-wrap">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th>供应商</th>
                  <th>类型</th>
                  <th>商品</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <button disabled={busy} onClick={() => void edit(row.id)}>
                        {row.name}
                      </button>
                    </td>
                    <td>{kindLabels[row.kind]}</td>
                    <td>{row.productCount}</td>
                    <td>{row.archivedAt ? "已归档" : "有效"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">没有匹配的供应商。</p>
        )}
      </section>
    </>
  );
}
