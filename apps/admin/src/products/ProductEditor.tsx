import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, send, type Tag } from "../api";
import type { Catalog } from "./ProductsPage";
import {
  categoryNames,
  descriptionFields,
  designFields,
  dimensionNames,
  features,
  fiberNames,
  fitFields,
  fresh,
  glossNames,
  gussetFields,
  patterns,
  removeOption,
  replace,
  seasons,
  without,
  type Attr,
  type Field,
  type Gusset,
  type OptionMap,
  type ProductForm,
} from "./product-form";

function Choices({
  options,
  placeholder = "未填写",
}: {
  options: OptionMap;
  placeholder?: string;
}) {
  return (
    <>
      <option value="">{placeholder}</option>
      {Object.entries(options).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </>
  );
}
function Checks({
  options,
  selected,
  onChange,
}: {
  options: OptionMap;
  selected: string[];
  onChange: (items: string[]) => void;
}) {
  return (
    <div className="checks">
      {Object.entries(options).map(([value, label]) => (
        <label key={value}>
          <input
            type="checkbox"
            checked={selected.includes(value)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...selected, value]
                  : selected.filter((item) => item !== value),
              )
            }
          />
          {label}
        </label>
      ))}
    </div>
  );
}
function Fields({
  fields,
  values,
  onChange,
}: {
  fields: Field[];
  values: Attr;
  onChange: (values: Attr) => void;
}) {
  const change = (key: string, value: string | number | undefined) =>
    onChange({ ...values, [key]: value });
  return (
    <div className="grid">
      {fields.map(([key, label, options]) => (
        <label key={key}>
          {label}
          {options && typeof options === "object" ? (
            <select
              value={String(values[key] ?? "")}
              onChange={(event) => change(key, event.target.value || undefined)}
            >
              <Choices options={options} />
            </select>
          ) : (
            <input
              type={options === "number" ? "number" : "text"}
              step={options === "number" ? "any" : undefined}
              value={String(values[key] ?? "")}
              onChange={(event) =>
                change(
                  key,
                  event.target.value
                    ? options === "number"
                      ? Number(event.target.value)
                      : event.target.value
                    : undefined,
                )
              }
            />
          )}
        </label>
      ))}
    </div>
  );
}
const scopeNames = {
  product: "整款",
  color: "某种颜色",
  size: "某个尺码",
  variant: "某个实际组合",
};

export function ProductEditor({
  id,
  catalog,
  tags,
  onClose,
  onExpired,
}: {
  id: string | null;
  catalog: Catalog;
  tags: Tag[];
  onClose: () => void;
  onExpired: () => void;
}) {
  const [value, set] = useState<ProductForm>(fresh);
  const [loading, setLoading] = useState(!!id);
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [recordId, setRecordId] = useState(id);
  function fail(error: unknown) {
    if (error instanceof ApiError && error.status === 401) onExpired();
    else setError((error as Error).message);
  }
  async function load(id: string) {
    const { archivedAt, ...draft } = await api<
      ProductForm & { archivedAt: string | null }
    >(`/products/${id}`);
    set(draft);
    setArchived(!!archivedAt);
  }
  useEffect(() => {
    if (id)
      load(id)
        .catch(fail)
        .finally(() => setLoading(false));
  }, [id]);
  const update = <K extends keyof ProductForm>(key: K, next: ProductForm[K]) =>
    set((current) => ({ ...current, [key]: next }));
  const present = (key: "color" | "size") =>
    value[`${key}Status`] === "available";
  const namedVariant = (variant: ProductForm["variants"][number]) =>
    [
      variant.color === null ? "" : value.colors[variant.color]?.label,
      variant.size === null ? "" : value.sizes[variant.size]?.label,
    ]
      .filter(Boolean)
      .join(" · ") || "未选颜色和尺码";
  const rawFeatures = (value.design.extraFeatures ?? []) as string[];
  const withSkirt =
    value.categoryCode === "hosiery_skirt" ||
    value.categoryCode === "hosiery_dress" ||
    rawFeatures.includes("added_skirt");
  const upper = ["hosiery_top", "hosiery_bodysuit", "hosiery_dress"].includes(
    value.categoryCode,
  );
  const independent = [
    "ankle",
    "knee_high",
    "over_knee",
    "thigh_high",
  ].includes(value.categoryCode);
  const legs =
    independent ||
    ["pantyhose", "hosiery_bodysuit"].includes(value.categoryCode) ||
    rawFeatures.includes("integrated_legs");
  const shownDesign = designFields.filter(([key]) => {
    if (
      ["skirtLength", "skirtShape", "bodiceConnection", "skirtLining"].includes(
        key,
      )
    )
      return withSkirt;
    if (["neckline", "sleeveLength", "hem"].includes(key)) return upper;
    if (["footShape", "toeReinforcement"].includes(key))
      return value.design.footEnd === "covered";
    if (["footEnd", "toePost", "legLength"].includes(key)) return legs;
    if (key === "pantySectionThickening")
      return value.categoryCode === "pantyhose";
    if (["gussetThickening", "gussetLining"].includes(key)) return !independent;
    return true;
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { id } = await send<{ id: string }>(
        recordId ? `/products/${recordId}` : "/products",
        recordId ? "PUT" : "POST",
        value,
      );
      setRecordId(id);
      await load(id);
      setMessage("商品已保存。");
      window.scrollTo({ top: 0 });
    } catch (error) {
      fail(error);
      window.scrollTo({ top: 0 });
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!recordId || !window.confirm("确定归档此商品？")) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await send(`/products/${recordId}/archive`, "POST");
      setArchived(true);
      setMessage("商品已归档。");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }
  function changeDimension(
    kind: "color" | "size",
    state: ProductForm["colorStatus"],
  ) {
    const key = kind === "color" ? "colors" : "sizes";
    if (
      state !== "available" &&
      value[key].length &&
      !window.confirm("清除此维度会同时移除关联的组合和裆部补录。继续？")
    )
      return;
    set((current) => {
      const cleaned =
        state === "available"
          ? current
          : current[key].reduceRight(
              (result, _, i) => removeOption(result, kind, i),
              current,
            );
      return { ...cleaned, [`${kind}Status`]: state };
    });
  }
  return (
    <>
      <div className="heading">
        <div className="row">
          <button onClick={onClose}>返回商品列表</button>
          <h1>{recordId ? "编辑商品" : "新建商品"}</h1>
          {archived && <span className="badge">已归档</span>}
        </div>
        {recordId && !archived && (
          <button className="danger" disabled={busy} onClick={archive}>
            归档商品
          </button>
        )}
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
      {loading ? (
        <p>正在读取商品…</p>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={busy || archived} className="editor-fields">
            <section className="panel">
              <h2>商品身份</h2>
              <div className="grid">
                <label>
                  品牌
                  <select
                    required
                    value={value.brandId}
                    onChange={(event) => update("brandId", event.target.value)}
                  >
                    <Choices
                      options={Object.fromEntries(
                        catalog.brands.map((row) => [row.id, row.displayName]),
                      )}
                      placeholder="选择品牌"
                    />
                  </select>
                </label>
                <label>
                  款号
                  <input
                    required
                    value={value.modelNumber}
                    onChange={(event) =>
                      update("modelNumber", event.target.value)
                    }
                    maxLength={200}
                  />
                </label>
                <label>
                  商品显示名
                  <input
                    value={value.displayName ?? ""}
                    onChange={(event) =>
                      update("displayName", event.target.value || null)
                    }
                    maxLength={200}
                  />
                </label>
                <label>
                  主要类别
                  <select
                    required
                    value={value.categoryCode}
                    onChange={(event) => {
                      const categoryCode = event.target.value;
                      if (
                        (Object.keys(value.design).some(
                          (key) => value.design[key] !== undefined,
                        ) ||
                          value.gussets.length) &&
                        !window.confirm(
                          "更换主要类别会清除已录入的结构和裆部属性。继续？",
                        )
                      )
                        return;
                      set({ ...value, categoryCode, design: {}, gussets: [] });
                    }}
                  >
                    <option value="">选择类别</option>
                    {catalog.categories
                      .filter(([, parent]) => !parent)
                      .map(([code]) => {
                        const children = catalog.categories.filter(
                          ([, parent]) => parent === code,
                        );
                        return children.length ? (
                          <optgroup key={code} label={categoryNames[code]}>
                            {children.map(([child]) => (
                              <option key={child} value={child}>
                                {categoryNames[child]}
                              </option>
                            ))}
                          </optgroup>
                        ) : (
                          <option key={code} value={code}>
                            {categoryNames[code]}
                          </option>
                        );
                      })}
                  </select>
                </label>
                <label>
                  整款光泽度
                  <select
                    value={value.gloss ?? ""}
                    onChange={(event) =>
                      update("gloss", event.target.value || null)
                    }
                  >
                    <Choices options={glossNames} />
                  </select>
                </label>
              </div>
            </section>
            <section className="panel">
              <h2>共用属性</h2>
              <Fields
                fields={descriptionFields}
                values={value.description}
                onChange={(next) => update("description", next)}
              />
              <fieldset className="subform">
                <legend>花纹</legend>
                <Checks
                  options={patterns}
                  selected={(value.description.patterns ?? []) as string[]}
                  onChange={(items) =>
                    update("description", {
                      ...value.description,
                      patterns:
                        items.at(-1) === "none"
                          ? ["none"]
                          : items.length > 1
                            ? items.filter((item) => item !== "none")
                            : items,
                    })
                  }
                />
              </fieldset>
              <fieldset className="subform">
                <legend>适穿季节</legend>
                <Checks
                  options={seasons}
                  selected={(value.description.seasons ?? []) as string[]}
                  onChange={(items) =>
                    update("description", {
                      ...value.description,
                      seasons: items,
                    })
                  }
                />
              </fieldset>
              <fieldset className="subform">
                <legend>穿着场景</legend>
                <Checks
                  options={Object.fromEntries(
                    tags.map((tag) => [
                      tag.id,
                      tag.labels["zh-CN"] ?? tag.code,
                    ]),
                  )}
                  selected={value.tagIds}
                  onChange={(items) => update("tagIds", items)}
                />
              </fieldset>
              <fieldset className="subform">
                <legend>材质组成</legend>
                <div className="grid">
                  {catalog.fibers.map((code) => {
                    const fiber = value.fibers.find((row) => row.code === code);
                    return (
                      <div className="stack" key={code}>
                        <label>
                          <span>
                            <input
                              type="checkbox"
                              checked={!!fiber}
                              onChange={(event) =>
                                update(
                                  "fibers",
                                  event.target.checked
                                    ? [...value.fibers, { code, percent: null }]
                                    : value.fibers.filter(
                                        (row) => row.code !== code,
                                      ),
                                )
                              }
                            />{" "}
                            {fiberNames[code]}
                          </span>
                        </label>
                        {fiber && (
                          <input
                            aria-label={`${fiberNames[code]}比例`}
                            type="number"
                            min="0.01"
                            max="100"
                            step="any"
                            placeholder="比例 %（选填）"
                            value={fiber.percent ?? ""}
                            onChange={(event) =>
                              update(
                                "fibers",
                                value.fibers.map((row) =>
                                  row.code === code
                                    ? {
                                        ...row,
                                        percent:
                                          event.target.value === ""
                                            ? null
                                            : Number(event.target.value),
                                      }
                                    : row,
                                ),
                              )
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            </section>
            <section className="panel">
              <h2>类别结构</h2>
              <fieldset className="subform">
                <legend>附加结构</legend>
                <Checks
                  options={
                    value.categoryCode === "pantyhose" ||
                    value.categoryCode === "hosiery_bodysuit"
                      ? features
                      : { integrated_legs: features.integrated_legs }
                  }
                  selected={rawFeatures}
                  onChange={(items) => {
                    const design: ProductForm["design"] = {
                      ...value.design,
                      extraFeatures: items,
                    };
                    if (
                      !items.includes("added_skirt") &&
                      !["hosiery_dress", "hosiery_skirt"].includes(
                        value.categoryCode,
                      )
                    )
                      for (const key of [
                        "skirtLength",
                        "skirtShape",
                        "bodiceConnection",
                        "skirtLining",
                      ])
                        delete design[key as keyof Attr];
                    update("design", design);
                  }}
                />
              </fieldset>
              <Fields
                fields={shownDesign}
                values={value.design}
                onChange={(next) => {
                  if (next.footEnd !== "covered") {
                    delete next.footShape;
                    delete next.toeReinforcement;
                  }
                  update("design", next);
                }}
              />
            </section>
            <section className="panel">
              <h2>颜色、尺码与实际组合</h2>
              <div className="grid">
                {(["color", "size"] as const).map((kind) => (
                  <label key={kind}>
                    {kind === "color" ? "颜色维度" : "尺码维度"}
                    <select
                      value={value[`${kind}Status`]}
                      onChange={(event) =>
                        changeDimension(
                          kind,
                          event.target.value as ProductForm["colorStatus"],
                        )
                      }
                    >
                      {Object.entries(dimensionNames).map(([key, name]) => (
                        <option key={key} value={key}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {present("color") && (
                <fieldset className="subform">
                  <legend>颜色</legend>
                  {value.colors.map((row, i) => (
                    <div key={row.id ?? i} className="option-row">
                      <div className="grid">
                        <label>
                          颜色名
                          <input
                            required
                            value={row.label}
                            onChange={(event) =>
                              update(
                                "colors",
                                replace(value.colors, i, {
                                  ...row,
                                  label: event.target.value,
                                }),
                              )
                            }
                          />
                        </label>
                        <label>
                          品牌色号
                          <input
                            value={row.brandColorCode ?? ""}
                            onChange={(event) =>
                              update(
                                "colors",
                                replace(value.colors, i, {
                                  ...row,
                                  brandColorCode: event.target.value || null,
                                }),
                              )
                            }
                          />
                        </label>
                        <label>
                          该颜色光泽度
                          <select
                            value={row.gloss ?? ""}
                            onChange={(event) =>
                              update(
                                "colors",
                                replace(value.colors, i, {
                                  ...row,
                                  gloss: event.target.value || null,
                                }),
                              )
                            }
                          >
                            <Choices
                              options={glossNames}
                              placeholder="沿用整款（如已填）"
                            />
                          </select>
                        </label>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => set(removeOption(value, "color", i))}
                        >
                          移除颜色
                        </button>
                      </div>
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        update("colors", [
                          ...value.colors,
                          { label: "", brandColorCode: null, gloss: null },
                        ])
                      }
                    >
                      添加颜色
                    </button>
                  </div>
                </fieldset>
              )}
              {present("size") && (
                <fieldset className="subform">
                  <legend>尺码</legend>
                  {value.sizes.map((row, i) => {
                    const change = (next: typeof row) =>
                      update("sizes", replace(value.sizes, i, next));
                    return (
                      <div key={row.id ?? i} className="option-row">
                        <label>
                          尺码标记
                          <input
                            required
                            value={row.label}
                            onChange={(event) =>
                              change({ ...row, label: event.target.value })
                            }
                          />
                        </label>
                        {row.ranges.map((range, ri) => (
                          <div className="grid" key={ri}>
                            {Object.entries(fitFields).map(([key, label]) => (
                              <label key={key}>
                                {label}
                                <input
                                  type="number"
                                  min="1"
                                  step="any"
                                  value={range[key as keyof typeof range] ?? ""}
                                  onChange={(event) =>
                                    change({
                                      ...row,
                                      ranges: replace(row.ranges, ri, {
                                        ...range,
                                        [key]: event.target.value
                                          ? Number(event.target.value)
                                          : null,
                                      }),
                                    })
                                  }
                                />
                              </label>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                change({
                                  ...row,
                                  ranges: without(row.ranges, ri),
                                })
                              }
                            >
                              移除范围
                            </button>
                          </div>
                        ))}
                        <div className="cluster">
                          <button
                            type="button"
                            onClick={() =>
                              change({ ...row, ranges: [...row.ranges, {}] })
                            }
                          >
                            添加适穿范围
                          </button>
                          <button
                            type="button"
                            onClick={() => set(removeOption(value, "size", i))}
                          >
                            移除尺码
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        update("sizes", [
                          ...value.sizes,
                          { label: "", ranges: [] },
                        ])
                      }
                    >
                      添加尺码
                    </button>
                  </div>
                </fieldset>
              )}
              <fieldset className="subform">
                <legend>实际供应组合</legend>
                <p className="muted">每行记录一个已经确认的组合。</p>
                {value.variants.map((variant, i) => (
                  <div key={variant.id ?? i} className="cluster">
                    {(["color", "size"] as const).map((kind) => (
                      <label key={kind}>
                        {kind === "color" ? "颜色" : "尺码"}
                        <select
                          required={present(kind)}
                          disabled={!present(kind) || !!variant.id}
                          value={variant[kind] ?? ""}
                          onChange={(event) =>
                            update(
                              "variants",
                              replace(value.variants, i, {
                                ...variant,
                                [kind]: Number(event.target.value),
                              }),
                            )
                          }
                        >
                          <Choices
                            options={Object.fromEntries(
                              (kind === "color"
                                ? value.colors
                                : value.sizes
                              ).map((row, i) => [i, row.label || "未命名"]),
                            )}
                            placeholder={present(kind) ? "选择" : "无此维度"}
                          />
                        </select>
                      </label>
                    ))}
                    <button
                      type="button"
                      onClick={() => set(removeOption(value, "variant", i))}
                    >
                      移除组合
                    </button>
                  </div>
                ))}
                <div>
                  <button
                    type="button"
                    disabled={
                      value.colorStatus === "unknown" ||
                      value.sizeStatus === "unknown"
                    }
                    onClick={() =>
                      update("variants", [
                        ...value.variants,
                        { color: null, size: null },
                      ])
                    }
                  >
                    添加实际组合
                  </button>
                </div>
              </fieldset>
            </section>
            {!independent && (
              <section className="panel">
                <h2>裆部结构</h2>
                <p className="muted">
                  整款属性只录一次。颜色、尺码或实际组合有明确差异时，只补录差异项。
                </p>
                {value.gussets.map((row, i) => {
                  const change = (next: Gusset) =>
                    update("gussets", replace(value.gussets, i, next));
                  const optionLabels =
                    row.scope === "variant"
                      ? value.variants.map(namedVariant)
                      : row.scope === "color"
                        ? value.colors.map((color) => color.label)
                        : value.sizes.map((size) => size.label);
                  return (
                    <div key={i} className="option-row">
                      <div className="grid">
                        <label>
                          适用范围
                          <select
                            value={row.scope}
                            onChange={(event) =>
                              change({
                                ...row,
                                scope: event.target.value as Gusset["scope"],
                                index: null,
                              })
                            }
                          >
                            {Object.entries(scopeNames).map(([key, name]) => (
                              <option key={key} value={key}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </label>
                        {row.scope !== "product" && (
                          <label>
                            对应选项
                            <select
                              required
                              value={row.index ?? ""}
                              onChange={(event) =>
                                change({
                                  ...row,
                                  index: Number(event.target.value),
                                })
                              }
                            >
                              <Choices
                                options={Object.fromEntries(
                                  optionLabels.map((label, index) => [
                                    index,
                                    label || "未命名",
                                  ]),
                                )}
                                placeholder="选择适用范围"
                              />
                            </select>
                          </label>
                        )}
                      </div>
                      <Fields
                        fields={gussetFields}
                        values={row.attributes}
                        onChange={(attributes) =>
                          change({ ...row, attributes })
                        }
                      />
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            update("gussets", without(value.gussets, i))
                          }
                        >
                          移除结构记录
                        </button>
                      </div>
                    </div>
                  );
                })}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      update("gussets", [
                        ...value.gussets,
                        {
                          scope: value.gussets.some(
                            (row) => row.scope === "product",
                          )
                            ? "size"
                            : "product",
                          index: null,
                          attributes: {},
                        },
                      ])
                    }
                  >
                    添加裆部结构
                  </button>
                </div>
              </section>
            )}
            <div className="cluster">
              <button className="primary">保存商品</button>
            </div>
          </fieldset>
        </form>
      )}
    </>
  );
}
