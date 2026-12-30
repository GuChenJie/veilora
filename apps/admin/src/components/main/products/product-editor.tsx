"use client";

import { Button } from "@/components/ui/button";

import ConfirmDialog, {
  type Confirmation,
} from "@/components/common/confirm-dialog";
import ComponentCard from "@/components/common/component-card";
import PageBreadcrumb from "@/components/common/page-breadcrumb";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError, send, type Tag } from "@/api";
import type { Catalog } from "./index";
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
  placeholder,
  translate = false,
}: {
  options: OptionMap;
  translate?: boolean;
  placeholder?: string;
}) {
  const t = useTranslations("products");
  return (
    <>
      <option value="">{placeholder ?? t("notSpecified")}</option>
      {Object.entries(options).map(([value, label]) => (
        <option key={value} value={value}>
          {translate ? t(label) : label}
        </option>
      ))}
    </>
  );
}
function Checks({
  options,
  translate = true,
  selected,
  onChange,
}: {
  options: OptionMap;
  translate?: boolean;
  selected: string[];
  onChange: (items: string[]) => void;
}) {
  const t = useTranslations("products");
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
          {translate ? t(label) : label}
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
  const t = useTranslations("products");
  const change = (key: string, value: string | number | undefined) =>
    onChange({ ...values, [key]: value });
  return (
    <div className="form-grid">
      {fields.map(([key, label, options]) => (
        <label key={key}>
          {t(label)}
          {options && typeof options === "object" ? (
            <select
              value={String(values[key] ?? "")}
              onChange={(event) => change(key, event.target.value || undefined)}
            >
              <Choices translate options={options} />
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
  product: "wholeProduct",
  color: "aColor",
  size: "aSize",
  variant: "anActualVariant",
};

export default function ProductEditor({
  id,
  catalog,
  tags,
  onClose,
  onMissing,
  onSaved,
  onExpired,
}: {
  id: string | null;
  catalog: Catalog;
  tags: Tag[];
  onClose: () => void;
  onMissing: () => void;
  onSaved: (id: string) => void;
  onExpired: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("products");
  const nav = useTranslations("sidebar");
  const [value, set] = useState<ProductForm>(fresh);
  const [loading, setLoading] = useState(!!id);
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [recordId, setRecordId] = useState(id);
  const fail = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) onExpired();
      else if (error instanceof ApiError && error.status === 404 && id)
        onMissing();
      else setError((error as Error).message);
    },
    [id, onExpired, onMissing],
  );
  const load = useCallback(async (id: string) => {
    const { archivedAt, ...draft } = await api<
      ProductForm & { archivedAt: string | null }
    >(`/products/${id}`);
    set(draft);
    setArchived(!!archivedAt);
  }, []);
  useEffect(() => {
    if (id)
      load(id)
        .catch(fail)
        .finally(() => setLoading(false));
  }, [id, fail, load]);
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
      .join(" · ") || t("noColorOrSizeSelected");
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
      const wasNew = !recordId;
      setRecordId(id);
      await load(id);
      setMessage(t("productSaved"));
      if (wasNew) onSaved(id);
      window.scrollTo({ top: 0 });
    } catch (error) {
      fail(error);
      window.scrollTo({ top: 0 });
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!recordId) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await send(`/products/${recordId}/archive`, "POST");
      setArchived(true);
      setMessage(t("productArchived"));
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
    const apply = () =>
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
    if (state !== "available" && value[key].length) {
      setConfirmation({
        title: t(kind === "color" ? "colorDimension" : "sizeDimension"),
        description: t("clearingThisDimensionAlsoRemovesRelated"),
        action: apply,
      });
    } else apply();
  }

  return (
    <>
      <PageBreadcrumb
        title={recordId ? t("editProduct") : t("newProduct")}
        parent={{ title: nav("products"), href: "/products" }}
      >
        <div className="cluster">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("backToProducts")}
          </Button>
          {archived && <span className="badge">{t("archived")}</span>}
          {recordId && !archived && (
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() =>
                setConfirmation({
                  title: t("archiveThisProduct"),
                  action: () => void archive(),
                })
              }
            >
              {t("archiveProduct")}
            </Button>
          )}
        </div>
      </PageBreadcrumb>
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
        <p>{t("loadingProduct")}</p>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={busy || archived} className="editor-fields">
            <ComponentCard title={t("productIdentity")}>
              <div className="form-grid">
                <label>
                  {t("brand")}
                  <select
                    required
                    value={value.brandId}
                    onChange={(event) => update("brandId", event.target.value)}
                  >
                    <Choices
                      options={Object.fromEntries(
                        catalog.brands.map((row) => [row.id, row.displayName]),
                      )}
                      placeholder={t("selectABrand")}
                    />
                  </select>
                </label>
                <label>
                  {t("modelNumber")}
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
                  {t("productDisplayName")}
                  <input
                    value={value.displayName ?? ""}
                    onChange={(event) =>
                      update("displayName", event.target.value || null)
                    }
                    maxLength={200}
                  />
                </label>
                <label>
                  {t("primaryCategory")}
                  <select
                    required
                    value={value.categoryCode}
                    onChange={(event) => {
                      const categoryCode = event.target.value;
                      const apply = () =>
                        set((current) => ({
                          ...current,
                          categoryCode,
                          design: {},
                          gussets: [],
                        }));
                      if (
                        Object.keys(value.design).some(
                          (key) => value.design[key] !== undefined,
                        ) ||
                        value.gussets.length
                      ) {
                        setConfirmation({
                          title: t("primaryCategory"),
                          description: t(
                            "changingThePrimaryCategoryClearsRecorded",
                          ),
                          action: apply,
                        });
                      } else apply();
                    }}
                  >
                    <option value="">{t("chooseACategory")}</option>
                    {catalog.categories
                      .filter(([, parent]) => !parent)
                      .map(([code]) => {
                        const children = catalog.categories.filter(
                          ([, parent]) => parent === code,
                        );
                        return children.length ? (
                          <optgroup
                            key={code}
                            label={
                              categoryNames[code]
                                ? t(categoryNames[code])
                                : code
                            }
                          >
                            {children.map(([child]) => (
                              <option key={child} value={child}>
                                {categoryNames[child]
                                  ? t(categoryNames[child])
                                  : child}
                              </option>
                            ))}
                          </optgroup>
                        ) : (
                          <option key={code} value={code}>
                            {categoryNames[code]
                              ? t(categoryNames[code])
                              : code}
                          </option>
                        );
                      })}
                  </select>
                </label>
                <label>
                  {t("productSheen")}
                  <select
                    value={value.gloss ?? ""}
                    onChange={(event) =>
                      update("gloss", event.target.value || null)
                    }
                  >
                    <Choices translate options={glossNames} />
                  </select>
                </label>
              </div>
            </ComponentCard>
            <ComponentCard title={t("sharedAttributes")}>
              <Fields
                fields={descriptionFields}
                values={value.description}
                onChange={(next) => update("description", next)}
              />
              <fieldset className="subform">
                <legend>{t("pattern")}</legend>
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
                <legend>{t("suitableSeasons")}</legend>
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
                <legend>{t("occasions")}</legend>
                <Checks
                  translate={false}
                  options={Object.fromEntries(
                    tags.map((tag) => [tag.id, tag.labels[locale] ?? tag.code]),
                  )}
                  selected={value.tagIds}
                  onChange={(items) => update("tagIds", items)}
                />
              </fieldset>
              <fieldset className="subform">
                <legend>{t("fiberComposition")}</legend>
                <div className="form-grid">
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
                            {t(fiberNames[code])}
                          </span>
                        </label>
                        {fiber && (
                          <input
                            aria-label={`${t(fiberNames[code])}比例`}
                            type="number"
                            min="0.01"
                            max="100"
                            step="any"
                            placeholder={t("percentageOptional")}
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
            </ComponentCard>
            <ComponentCard title={t("categoryConstruction")}>
              <fieldset className="subform">
                <legend>{t("additionalConstruction")}</legend>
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
            </ComponentCard>
            <ComponentCard title={t("colorsSizesAndActualVariants")}>
              <div className="form-grid">
                {(["color", "size"] as const).map((kind) => (
                  <label key={kind}>
                    {kind === "color"
                      ? t("colorDimension")
                      : t("sizeDimension")}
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
                          {t(name)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {present("color") && (
                <fieldset className="subform">
                  <legend>{t("color")}</legend>
                  {value.colors.map((row, i) => (
                    <div key={row.id ?? i} className="option-row">
                      <div className="form-grid">
                        <label>
                          {t("colorName")}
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
                          {t("brandColorCode")}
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
                          {t("colorSheen")}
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
                              translate
                              options={glossNames}
                              placeholder={t("inheritProductSheenIfSet")}
                            />
                          </select>
                        </label>
                      </div>
                      <div>
                        <Button
                          variant="outline"
                          type="button"
                          onClick={() => set(removeOption(value, "color", i))}
                        >
                          {t("removeColor")}
                        </Button>
                      </div>
                    </div>
                  ))}
                  <div>
                    <Button
                      variant="outline"
                      type="button"
                      onClick={() =>
                        update("colors", [
                          ...value.colors,
                          { label: "", brandColorCode: null, gloss: null },
                        ])
                      }
                    >
                      {t("addColor")}
                    </Button>
                  </div>
                </fieldset>
              )}
              {present("size") && (
                <fieldset className="subform">
                  <legend>{t("size")}</legend>
                  {value.sizes.map((row, i) => {
                    const change = (next: typeof row) =>
                      update("sizes", replace(value.sizes, i, next));
                    return (
                      <div key={row.id ?? i} className="option-row">
                        <label>
                          {t("sizeLabel")}
                          <input
                            required
                            value={row.label}
                            onChange={(event) =>
                              change({ ...row, label: event.target.value })
                            }
                          />
                        </label>
                        {row.ranges.map((range, ri) => (
                          <div className="form-grid" key={ri}>
                            {Object.entries(fitFields).map(([key, label]) => (
                              <label key={key}>
                                {t(label)}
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
                            <Button
                              variant="outline"
                              type="button"
                              onClick={() =>
                                change({
                                  ...row,
                                  ranges: without(row.ranges, ri),
                                })
                              }
                            >
                              {t("removeRange")}
                            </Button>
                          </div>
                        ))}
                        <div className="cluster">
                          <Button
                            variant="outline"
                            type="button"
                            onClick={() =>
                              change({ ...row, ranges: [...row.ranges, {}] })
                            }
                          >
                            {t("addFitRange")}
                          </Button>
                          <Button
                            variant="outline"
                            type="button"
                            onClick={() => set(removeOption(value, "size", i))}
                          >
                            {t("removeSize")}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  <div>
                    <Button
                      variant="outline"
                      type="button"
                      onClick={() =>
                        update("sizes", [
                          ...value.sizes,
                          { label: "", ranges: [] },
                        ])
                      }
                    >
                      {t("addSize")}
                    </Button>
                  </div>
                </fieldset>
              )}
              <fieldset className="subform">
                <legend>{t("actualVariants")}</legend>
                <p className="muted">{t("enterOneConfirmedVariantPerRow")}</p>
                {value.variants.map((variant, i) => (
                  <div key={variant.id ?? i} className="cluster">
                    {(["color", "size"] as const).map((kind) => (
                      <label key={kind}>
                        {kind === "color" ? t("color") : t("size")}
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
                              ).map((row, i) => [i, row.label || t("unnamed")]),
                            )}
                            placeholder={
                              present(kind) ? t("select") : t("noSuchDimension")
                            }
                          />
                        </select>
                      </label>
                    ))}
                    <Button
                      variant="outline"
                      type="button"
                      onClick={() => set(removeOption(value, "variant", i))}
                    >
                      {t("removeVariant")}
                    </Button>
                  </div>
                ))}
                <div>
                  <Button
                    variant="outline"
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
                    {t("addActualVariant")}
                  </Button>
                </div>
              </fieldset>
            </ComponentCard>
            {!independent && (
              <ComponentCard title={t("gussetConstruction")}>
                <p className="muted">
                  {t("recordProductwideAttributesOnceForA")}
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
                      <div className="form-grid">
                        <label>
                          {t("scope")}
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
                                {t(name)}
                              </option>
                            ))}
                          </select>
                        </label>
                        {row.scope !== "product" && (
                          <label>
                            {t("matchingOption")}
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
                                    label || t("unnamed"),
                                  ]),
                                )}
                                placeholder={t("chooseAScope")}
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
                        <Button
                          variant="outline"
                          type="button"
                          onClick={() =>
                            update("gussets", without(value.gussets, i))
                          }
                        >
                          {t("removeConstructionRecord")}
                        </Button>
                      </div>
                    </div>
                  );
                })}
                <div>
                  <Button
                    variant="outline"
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
                    {t("addGussetConstruction")}
                  </Button>
                </div>
              </ComponentCard>
            )}
            <div className="cluster">
              <Button type="submit" variant="default">
                {t("saveProduct")}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      <ConfirmDialog
        request={confirmation}
        dismiss={() => setConfirmation(null)}
      />
    </>
  );
}
