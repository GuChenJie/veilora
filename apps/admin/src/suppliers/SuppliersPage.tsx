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
type Dropship =
  "none" | "domestic" | "international" | "domestic_and_international";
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
  dropshipScope: Dropship;
  dropshipDomesticAddress: string | null;
  dropshipInternationalAddress: string | null;
  platform: string;
  platformShopUrl: string | null;
  platformYears: number | null;
  supplierRating: string | null;
  platformBadge: string | null;
  mainBusiness: string | null;
  legalName: string | null;
  foundedOn: string | null;
  legalRepresentative: string | null;
  enterpriseStatus: string | null;
  areaSqm: number | null;
  employeeCount: number | null;
  productionEmployeeCount: number | null;
  equipmentCount: number | null;
  equipmentSummary: string | null;
  coreMaterials: string | null;
  warehouseProvince: string | null;
  onlinePlatformCount: number | null;
  oemPercent: number | null;
  odmPercent: number | null;
  rdEngineerCount: number | null;
  annualNewStyleCount: number | null;
  sampleLeadDays: number | null;
  qualityInspectionType: string | null;
  province: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactWechat: string | null;
  notes: string | null;
  products: ProductLink[];
};
type ListRow = Pick<
  SupplierForm,
  "name" | "kind" | "dropshipScope" | "platform" | "province" | "city"
> & {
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
const dropshipLabels: Record<Dropship, string> = {
  none: "不代发",
  domestic: "代发国内",
  international: "代发国外",
  domestic_and_international: "代发国内和国外",
};
const fresh: SupplierForm = {
  name: "",
  kind: "factory",
  dropshipScope: "none",
  dropshipDomesticAddress: null,
  dropshipInternationalAddress: null,
  platform: "1688",
  platformShopUrl: null,
  platformYears: null,
  supplierRating: null,
  platformBadge: null,
  mainBusiness: null,
  legalName: null,
  foundedOn: null,
  legalRepresentative: null,
  enterpriseStatus: null,
  areaSqm: null,
  employeeCount: null,
  productionEmployeeCount: null,
  equipmentCount: null,
  equipmentSummary: null,
  coreMaterials: null,
  warehouseProvince: null,
  onlinePlatformCount: null,
  oemPercent: null,
  odmPercent: null,
  rdEngineerCount: null,
  annualNewStyleCount: null,
  sampleLeadDays: null,
  qualityInspectionType: null,
  province: null,
  city: null,
  district: null,
  address: null,
  contactName: null,
  contactPhone: null,
  contactWechat: null,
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
              来源平台
              <input
                required
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
              />
            </label>
            <label>
              平台经营年限
              <input
                type="number"
                min="0"
                value={form.platformYears ?? ""}
                onChange={(e) =>
                  setForm({ ...form, platformYears: number(e.target.value) })
                }
              />
            </label>
            <label>
              平台评级/身份
              <input
                placeholder="如五星供应商、超级工厂"
                value={form.supplierRating ?? ""}
                onChange={(e) =>
                  setForm({ ...form, supplierRating: text(e.target.value) })
                }
              />
            </label>
            <label>
              主营业务
              <input
                value={form.mainBusiness ?? ""}
                onChange={(e) =>
                  setForm({ ...form, mainBusiness: text(e.target.value) })
                }
              />
            </label>
            <label className="span-2">
              平台店铺/供应商页面
              <input
                type="url"
                value={form.platformShopUrl ?? ""}
                onChange={(e) =>
                  setForm({ ...form, platformShopUrl: text(e.target.value) })
                }
              />
            </label>
            <label>
              平台徽章/荣誉
              <input
                value={form.platformBadge ?? ""}
                onChange={(e) =>
                  setForm({ ...form, platformBadge: text(e.target.value) })
                }
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>代发能力</h2>
          <div className="grid supplier-grid">
            <label>
              代发范围
              <select
                value={form.dropshipScope}
                onChange={(e) =>
                  setForm({
                    ...form,
                    dropshipScope: e.target.value as Dropship,
                  })
                }
              >
                {Object.entries(dropshipLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="span-2">
              国内代发地址（预留，可空）
              <input
                value={form.dropshipDomesticAddress ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    dropshipDomesticAddress: text(e.target.value),
                  })
                }
              />
            </label>
            <label className="span-2">
              国外代发地址（预留，可空）
              <input
                value={form.dropshipInternationalAddress ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    dropshipInternationalAddress: text(e.target.value),
                  })
                }
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>企业与生产能力（选填）</h2>
          <div className="grid supplier-grid">
            <label>
              工商主体名称
              <input
                value={form.legalName ?? ""}
                onChange={(e) =>
                  setForm({ ...form, legalName: text(e.target.value) })
                }
              />
            </label>
            <label>
              成立日期
              <input
                type="date"
                value={form.foundedOn ?? ""}
                onChange={(e) =>
                  setForm({ ...form, foundedOn: text(e.target.value) })
                }
              />
            </label>
            <label>
              法定代表人
              <input
                value={form.legalRepresentative ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    legalRepresentative: text(e.target.value),
                  })
                }
              />
            </label>
            <label>
              企业状态
              <input
                value={form.enterpriseStatus ?? ""}
                onChange={(e) =>
                  setForm({ ...form, enterpriseStatus: text(e.target.value) })
                }
              />
            </label>
            <label>
              面积（㎡）
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.areaSqm ?? ""}
                onChange={(e) =>
                  setForm({ ...form, areaSqm: number(e.target.value) })
                }
              />
            </label>
            <label>
              员工人数
              <input
                type="number"
                min="0"
                value={form.employeeCount ?? ""}
                onChange={(e) =>
                  setForm({ ...form, employeeCount: number(e.target.value) })
                }
              />
            </label>
            <label>
              生产人员人数
              <input
                type="number"
                min="0"
                value={form.productionEmployeeCount ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    productionEmployeeCount: number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              设备数
              <input
                type="number"
                min="0"
                value={form.equipmentCount ?? ""}
                onChange={(e) =>
                  setForm({ ...form, equipmentCount: number(e.target.value) })
                }
              />
            </label>
            <label>
              设备说明
              <input
                placeholder="如缝纫机 30 台"
                value={form.equipmentSummary ?? ""}
                onChange={(e) =>
                  setForm({ ...form, equipmentSummary: text(e.target.value) })
                }
              />
            </label>
            <label>
              核心物料
              <input
                value={form.coreMaterials ?? ""}
                onChange={(e) =>
                  setForm({ ...form, coreMaterials: text(e.target.value) })
                }
              />
            </label>
            <label>
              仓储所在地
              <input
                value={form.warehouseProvince ?? ""}
                onChange={(e) =>
                  setForm({ ...form, warehouseProvince: text(e.target.value) })
                }
              />
            </label>
            <label>
              线上平台数
              <input
                type="number"
                min="0"
                value={form.onlinePlatformCount ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    onlinePlatformCount: number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              OEM（%）
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.oemPercent ?? ""}
                onChange={(e) =>
                  setForm({ ...form, oemPercent: number(e.target.value) })
                }
              />
            </label>
            <label>
              ODM（%）
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.odmPercent ?? ""}
                onChange={(e) =>
                  setForm({ ...form, odmPercent: number(e.target.value) })
                }
              />
            </label>
            <label>
              研发工程师人数
              <input
                type="number"
                min="0"
                value={form.rdEngineerCount ?? ""}
                onChange={(e) =>
                  setForm({ ...form, rdEngineerCount: number(e.target.value) })
                }
              />
            </label>
            <label>
              年均新款数
              <input
                type="number"
                min="0"
                value={form.annualNewStyleCount ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    annualNewStyleCount: number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              最短打样周期（天）
              <input
                type="number"
                min="0"
                value={form.sampleLeadDays ?? ""}
                onChange={(e) =>
                  setForm({ ...form, sampleLeadDays: number(e.target.value) })
                }
              />
            </label>
            <label>
              质检类型
              <input
                value={form.qualityInspectionType ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    qualityInspectionType: text(e.target.value),
                  })
                }
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>地址与联系人</h2>
          <div className="grid supplier-grid">
            {(
              [
                ["省", "province"],
                ["市", "city"],
                ["区/县", "district"],
                ["详细地址", "address"],
                ["联系人", "contactName"],
                ["联系电话", "contactPhone"],
                ["微信", "contactWechat"],
              ] as const
            ).map(([label, key]) => (
              <label
                key={key}
                className={key === "address" ? "span-2" : undefined}
              >
                {label}
                <input
                  value={form[key] ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, [key]: text(e.target.value) })
                  }
                />
              </label>
            ))}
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
          <p className="muted">管理上游主体、代发能力与采购商品关系。</p>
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
              placeholder="名称或地址"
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
                  <th>代发</th>
                  <th>平台</th>
                  <th>地区</th>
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
                    <td>{dropshipLabels[row.dropshipScope]}</td>
                    <td>{row.platform}</td>
                    <td>
                      {[row.province, row.city].filter(Boolean).join(" · ") ||
                        "—"}
                    </td>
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
