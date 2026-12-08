import { useEffect, useState } from "react";
import { api, send, type ProductSummary, type Tag } from "../api";
import type { Runner } from "./WorkEditor";

const purposes = {
  worn: "实拍穿着",
  ai_reference: "AI 生成参考",
  recommended: "推荐",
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
export function WorkAssociations({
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
  const [tagIds, setTags] = useState(initialTags);
  const [links, setLinks] = useState(initialLinks);
  const [choices, setChoices] = useState<Record<string, Options>>({});
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const ids = [...new Set(links.map((link) => link.productId))].filter(
      (id) => !choices[id],
    );
    for (const id of ids)
      api<Options>(`/products/${id}`)
        .then((options) => setChoices((old) => ({ ...old, [id]: options })))
        .catch((error) => setError(error.message));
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
    <section className="panel">
      <h2>标签与商品</h2>
      {locked && (
        <p className="notice">当前版本已公开。需要修正关联时，请先暂停作品。</p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <fieldset disabled={locked || busy} className="subform">
        <legend>作品标签</legend>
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
              {tag.labels["zh-CN"] ?? tag.code}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={locked || busy} className="subform">
        <legend>关联商品</legend>
        {links.map((link, index) => {
          const row = products.find((product) => product.id === link.productId);
          const options = choices[link.productId];
          return (
            <div className="option-row" key={`${link.productId}:${index}`}>
              <div className="cluster">
                <b>
                  {row?.brand} {row?.modelNumber} {row?.name}
                </b>
                <select
                  aria-label="商品用途"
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
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setLinks(links.filter((_, i) => i !== index));
                    markDirty();
                  }}
                >
                  移除关联
                </button>
              </div>
              {link.purpose !== "recommended" && (
                <div className="stack">
                  {link.images.map((placement) => (
                    <div className="cluster" key={placement.imageId}>
                      <span>
                        图片{" "}
                        {images.findIndex(
                          (image) => image.id === placement.imageId,
                        ) + 1}
                      </span>
                      <select
                        aria-label="实际颜色与尺码"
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
                        <option value="">规格未确认</option>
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
                              .join(" · ") || "无颜色和尺码维度"}
                          </option>
                        ))}
                      </select>
                      <button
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
                        移除单图引用
                      </button>
                    </div>
                  ))}
                  <select
                    aria-label="选择要关联商品的图片"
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
                    <option value="">选填单图引用</option>
                    {images.map(
                      (image, i) =>
                        !link.images.some(
                          (item) => item.imageId === image.id,
                        ) &&
                        (link.purpose === "ai_reference"
                          ? image.source === "ai"
                          : image.source !== "ai") && (
                          <option key={image.id} value={image.id}>
                            图片 {i + 1}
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
          aria-label="添加商品"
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
          <option value="">添加商品关联</option>
          {products
            .filter((row) => !row.archivedAt)
            .map((product) => (
              <option key={product.id} value={product.id}>
                {product.brand} {product.modelNumber} {product.name}
              </option>
            ))}
        </select>
        <div>
          <button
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
              }, "关联已保存。")
            }
          >
            保存标签与商品
          </button>
        </div>
      </fieldset>
    </section>
  );
}
