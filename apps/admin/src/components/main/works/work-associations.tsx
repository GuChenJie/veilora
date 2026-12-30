"use client";

import { Button } from "@/components/ui/button";

import ComponentCard from "@/components/common/component-card";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useState } from "react";
import { api, send, type ProductSummary, type Tag } from "@/api";
import type { Runner } from "./work-editor";

const purposes = {
  worn: "photographedOutfit",
  ai_reference: "aigeneratedReference",
  recommended: "recommendation",
} as const;
export type WorkLink = {
  productId: string;
  purpose: keyof typeof purposes;
  images: { imageId: string; variantId: string | null }[];
};
type Options = {
  colors: { label: string }[];
  sizes: { label: string }[];
  variants: { id: string; color: number | null; size: number | null }[];
};
export default function WorkAssociations({
  initialTags,
  initialLinks,
  tags,
  products,
  images,
  locked,
  base,
  busy,
  run,
  onDirty,
}: {
  initialTags: string[];
  initialLinks: WorkLink[];
  tags: Tag[];
  products: ProductSummary[];
  images: { id: string; source: string }[];
  locked: boolean;
  base: string;
  busy: boolean;
  run: Runner;
  onDirty: (dirty: boolean) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("works");
  const [tagIds, setTags] = useState(initialTags);
  const [links, setLinks] = useState(initialLinks);
  const [choices, setChoices] = useState<Record<string, Options>>({});
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const loadMissingChoices = useEffectEvent((currentLinks: WorkLink[]) => {
    const ids = [...new Set(currentLinks.map((link) => link.productId))].filter(
      (id) => !choices[id],
    );
    for (const id of ids)
      api<Options>(`/products/${id}`)
        .then((options) => setChoices((old) => ({ ...old, [id]: options })))
        .catch((error) => setError(error.message));
  });
  useEffect(() => {
    loadMissingChoices(links);
  }, [links]);
  const change = (index: number, link: WorkLink) => {
    setLinks(links.map((row, i) => (i === index ? link : row)));
    markDirty();
  };
  const markDirty = () => {
    setDirty(true);
    onDirty(true);
  };
  return (
    <ComponentCard title={t("tagsAndProducts")}>
      {locked && <p className="notice">{t("thisVersionIsPublicPauseThe")}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <fieldset disabled={locked || busy} className="subform">
        <legend>{t("workTags")}</legend>
        <div className="checks">
          {tags.map((tag) => (
            <label key={tag.id}>
              <input
                type="checkbox"
                checked={tagIds.includes(tag.id)}
                onChange={(event) => {
                  setTags(
                    event.target.checked
                      ? [...tagIds, tag.id]
                      : tagIds.filter((id) => id !== tag.id),
                  );
                  markDirty();
                }}
              />
              {tag.labels[locale] ?? tag.code}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={locked || busy} className="subform">
        <legend>{t("linkedProducts")}</legend>
        {links.map((link, index) => {
          const row = products.find((product) => product.id === link.productId);
          const options = choices[link.productId];
          return (
            <div className="option-row" key={`${link.productId}:${index}`}>
              <div className="cluster">
                <b>
                  {row?.brand ? `${row.brand} ` : ""}
                  {row?.modelNumber} {row?.name}
                </b>
                <select
                  aria-label={t("productPurpose")}
                  value={link.purpose}
                  onChange={(event) =>
                    change(index, {
                      ...link,
                      purpose: event.target.value as WorkLink["purpose"],
                      images: [],
                    })
                  }
                >
                  {Object.entries(purposes).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </select>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => {
                    setLinks(links.filter((_, i) => i !== index));
                    markDirty();
                  }}
                >
                  {t("removeAssociation")}
                </Button>
              </div>
              {link.purpose !== "recommended" && (
                <div className="stack">
                  {link.images.map((placement) => (
                    <div className="cluster" key={placement.imageId}>
                      <span>
                        {t("image")}{" "}
                        {images.findIndex(
                          (image) => image.id === placement.imageId,
                        ) + 1}
                      </span>
                      <select
                        aria-label={t("actualColorAndSize")}
                        value={placement.variantId ?? ""}
                        onChange={(event) =>
                          change(index, {
                            ...link,
                            images: link.images.map((item) =>
                              item.imageId === placement.imageId
                                ? {
                                    ...item,
                                    variantId: event.target.value || null,
                                  }
                                : item,
                            ),
                          })
                        }
                      >
                        <option value="">{t("unconfirmedVariant")}</option>
                        {options?.variants.map((variant) => (
                          <option key={variant.id} value={variant.id}>
                            {[
                              variant.color === null
                                ? ""
                                : options.colors[variant.color]?.label,
                              variant.size === null
                                ? ""
                                : options.sizes[variant.size]?.label,
                            ]
                              .filter(Boolean)
                              .join(" · ") || t("noColorOrSizeDimensions")}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() =>
                          change(index, {
                            ...link,
                            images: link.images.filter(
                              (item) => item.imageId !== placement.imageId,
                            ),
                          })
                        }
                      >
                        {t("removeImageReference")}
                      </Button>
                    </div>
                  ))}
                  <select
                    aria-label={t("chooseAnImageToLink")}
                    value=""
                    onChange={(event) => {
                      if (event.target.value)
                        change(index, {
                          ...link,
                          images: [
                            ...link.images,
                            { imageId: event.target.value, variantId: null },
                          ],
                        });
                    }}
                  >
                    <option value="">{t("optionalImageReference")}</option>
                    {images.map(
                      (image, i) =>
                        !link.images.some(
                          (item) => item.imageId === image.id,
                        ) &&
                        (link.purpose === "ai_reference"
                          ? image.source === "ai"
                          : image.source !== "ai") && (
                          <option key={image.id} value={image.id}>
                            {t("image")}
                            {i + 1}
                          </option>
                        ),
                    )}
                  </select>
                </div>
              )}
            </div>
          );
        })}
        <select
          aria-label={t("addProduct")}
          value=""
          onChange={(event) => {
            if (event.target.value) {
              setLinks([
                ...links,
                {
                  productId: event.target.value,
                  purpose: "recommended",
                  images: [],
                },
              ]);
              markDirty();
            }
          }}
        >
          <option value="">{t("addProductAssociation")}</option>
          {products
            .filter((row) => !row.archivedAt)
            .map((product) => (
              <option key={product.id} value={product.id}>
                {product.brand ? `${product.brand} ` : ""}
                {product.modelNumber} {product.name}
              </option>
            ))}
        </select>
        <div>
          <Button
            variant="outline"
            type="button"
            disabled={!dirty}
            onClick={() =>
              run(async () => {
                await send(`${base}/associations`, "PUT", {
                  tagIds,
                  products: links,
                });
                setDirty(false);
                onDirty(false);
              }, t("associationsSaved"))
            }
          >
            {t("saveTagsAndProducts")}
          </Button>
        </div>
      </fieldset>
    </ComponentCard>
  );
}
