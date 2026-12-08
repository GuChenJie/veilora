import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  api,
  ApiError,
  send,
  workStatuses,
  type ProductSummary,
  type Tag,
  type WorkStatus,
} from "../api";
import { WorkAssociations, type WorkLink } from "./WorkAssociations";

const sources = {
  original: "自有拍摄",
  licensed: "授权素材",
  brand: "品牌或供应商提供",
  external: "外部收集",
  submission: "用户投稿",
  ai: "AI 生成",
} as const;
const rights = {
  unknown: "未确认",
  cleared: "已确认可公开",
  denied: "不可公开",
} as const;
const eligibility = {
  pending: "待审核",
  approved: "审核通过",
  rejected: "审核不通过",
} as const;
type ImageDetails = {
  source: keyof typeof sources;
  rights: keyof typeof rights;
  sourceReference: string | null;
};
type Image = ImageDetails & {
  id: string;
  eligibility: keyof typeof eligibility;
};
type Text = {
  title: string;
  body: string | null;
  alt: { imageId: string; text: string }[];
};
type Arrangement = { imageIds: string[]; coverImageId: string | null };
const previewTitles = {
  work: "拟发布版本预览",
  text: "文案稿发布预览",
  images: "图片稿发布预览",
  public: "当前公开版",
};
type Preview = keyof typeof previewTitles;
type Detail = {
  work: { status: WorkStatus; firstPublishedAt: string | null };
  images: Image[];
  tagIds: string[];
  products: WorkLink[];
  texts: (Text & { id: string; slot: "draft" | "public" })[];
  sets: (Arrangement & { id: string; slot: "draft" | "public" })[];
  previews: Record<
    Exclude<Preview, "public">,
    { textId: string | null; setId: string | null }
  >;
};
const blankText: Text = { title: "", body: "", alt: [] };
const blankSet: Arrangement = { imageIds: [], coverImageId: null };
const pick = <T extends { slot: string }>(items: T[]) =>
  items.find((row) => row.slot === "draft") ??
  items.find((row) => row.slot === "public");
function ImageFields({
  data,
  onChange,
}: {
  data: ImageDetails;
  onChange: (data: ImageDetails) => void;
}) {
  return (
    <div className="grid">
      <label>
        来源
        <select
          value={data.source}
          onChange={(event) =>
            onChange({
              ...data,
              source: event.target.value as ImageDetails["source"],
            })
          }
        >
          {Object.entries(sources).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        授权
        <select
          value={data.rights}
          onChange={(event) =>
            onChange({
              ...data,
              rights: event.target.value as ImageDetails["rights"],
            })
          }
        >
          {Object.entries(rights).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        来源地址或说明
        <input
          value={data.sourceReference ?? ""}
          onChange={(event) =>
            onChange({ ...data, sourceReference: event.target.value || null })
          }
        />
      </label>
    </div>
  );
}
function ImageEditor({
  image,
  base,
  run,
  disabled,
}: {
  image: Image;
  base: string;
  run: Runner;
  disabled: boolean;
}) {
  const [data, setData] = useState<ImageDetails>(image);
  useEffect(
    () =>
      setData({
        source: image.source,
        rights: image.rights,
        sourceReference: image.sourceReference,
      }),
    [image],
  );
  const edited =
    image.source !== data.source ||
    image.rights !== data.rights ||
    image.sourceReference !== data.sourceReference;
  const path = `${base}/images/${image.id}`;
  return (
    <div className="image-row">
      <a href={`/api/admin${path}/original`} target="_blank" rel="noreferrer">
        <img loading="lazy" alt="后台原图" src={`/api/admin${path}/original`} />
      </a>
      <div className="stack">
        <p>
          <span className="badge">{eligibility[image.eligibility]}</span>
        </p>
        <ImageFields data={data} onChange={setData} />
        <div className="cluster">
          <button
            type="button"
            disabled={!edited || disabled}
            onClick={() =>
              run(
                () =>
                  send(path, "PUT", {
                    source: data.source,
                    rights: data.rights,
                    sourceReference: data.sourceReference,
                  }),
                "已保存图片资料。",
              )
            }
          >
            保存图片资料
          </button>
          <button
            type="button"
            disabled={edited || disabled}
            onClick={() =>
              run(
                () => send(`${path}/review`, "POST", { result: "approved" }),
                "图片审核通过。",
              )
            }
          >
            通过图片审核
          </button>
          <button
            type="button"
            className="danger"
            disabled={edited || disabled}
            onClick={() =>
              run(
                () => send(`${path}/review`, "POST", { result: "rejected" }),
                "已记录审核不通过。",
              )
            }
          >
            拒绝图片
          </button>
        </div>
      </div>
    </div>
  );
}
export type Runner = (
  operation: () => Promise<unknown>,
  message: string,
  refresh?: boolean,
) => Promise<void>;
export function WorkEditor({
  id,
  onClose,
  onExpired,
}: {
  id: string;
  onClose: () => void;
  onExpired: () => void;
}) {
  const base = `/works/${id}`;
  const [detail, setDetail] = useState<Detail>();
  const [tags, setTags] = useState<Tag[]>([]);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [text, setText] = useState<Text>(blankText);
  const [set, setSet] = useState<Arrangement>(blankSet);
  const [textDirty, setTextDirty] = useState(false);
  const [setDirty, setSetDirty] = useState(false);
  const [uploadInfo, setUploadInfo] = useState<ImageDetails>({
    source: "original",
    rights: "unknown",
    sourceReference: null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const noticeRef = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDialogElement>(null);
  const [previewTarget, setPreviewTarget] = useState<Preview | null>(null);
  const [linksDirty, setLinksDirty] = useState(false);
  const restoreOrPublish =
    detail?.work.status === "paused" ? "恢复发布" : "发布作品";
  const load = () =>
    api<Detail>(base).then((data) => {
      setDetail(data);
      return data;
    });
  function fail(error: unknown) {
    if (error instanceof ApiError && error.status === 401) onExpired();
    else {
      setError((error as Error).message);
      noticeRef.current?.scrollIntoView({ block: "nearest" });
    }
  }
  useEffect(() => {
    load()
      .then((data) => {
        setText(pick(data.texts) ?? blankText);
        setSet(pick(data.sets) ?? blankSet);
      })
      .catch(fail);
    api<Tag[]>("/api/public/tags").then(setTags).catch(fail);
    api<ProductSummary[]>("/products").then(setProducts).catch(fail);
  }, [id]);
  const run: Runner = async (operation, feedback, refresh = true) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      if (refresh) await load();
      setMessage(feedback);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };
  function setArrangement(next: Arrangement) {
    setSet(next);
    setSetDirty(true);
  }
  function move(index: number, by: number) {
    const imageIds = [...set.imageIds];
    [imageIds[index], imageIds[index + by]] = [
      imageIds[index + by],
      imageIds[index],
    ];
    setArrangement({ ...set, imageIds });
  }
  async function uploadFiles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const files = new FormData(form)
      .getAll("file")
      .filter((file): file is File => file instanceof File && file.size > 0);
    if (!files.length) return;
    await run(
      async () => {
        const added: string[] = [];
        try {
          for (const file of files) {
            const data = new FormData();
            data.append("file", file);
            data.append("source", uploadInfo.source);
            data.append("rights", uploadInfo.rights);
            if (uploadInfo.sourceReference)
              data.append("sourceReference", uploadInfo.sourceReference);
            try {
              added.push(
                (
                  await api<{ id: string }>(`${base}/images`, {
                    method: "POST",
                    body: data,
                  })
                ).id,
              );
            } catch (error) {
              if (error instanceof ApiError && error.status !== 401)
                throw new Error(`${file.name}：${error.message}`);
              throw error;
            }
          }
        } finally {
          if (added.length) {
            await load();
            setArrangement({
              coverImageId: set.coverImageId ?? added[0],
              imageIds: [...set.imageIds, ...added],
            });
            form.reset();
          }
        }
      },
      "图片已上传。保存图片编排后即可审核稿件。",
      false,
    );
  }
  if (!detail)
    return (
      <>
        <button onClick={onClose}>返回作品列表</button>
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : (
          <p>正在读取作品…</p>
        )}
      </>
    );
  const { work, images } = detail;
  const titleDirty = textDirty;
  const anyDirty = titleDirty || setDirty || linksDirty;
  const hasTextDraft = detail.texts.some((row) => row.slot === "draft");
  const hasImageDraft = detail.sets.some((row) => row.slot === "draft");
  const versions =
    previewTarget && previewTarget !== "public"
      ? detail.previews[previewTarget]
      : null;
  const visibleText = detail.texts.find((row) =>
    previewTarget === "public"
      ? row.slot === "public"
      : row.id === versions?.textId,
  );
  const visibleSet = detail.sets.find((row) =>
    previewTarget === "public"
      ? row.slot === "public"
      : row.id === versions?.setId,
  );
  const switchPreview = (target: Preview) => {
    setPreviewTarget(target);
    preview.current?.showModal();
  };
  return (
    <>
      <div className="heading">
        <div className="row">
          <button onClick={onClose}>返回作品列表</button>
          <h1>{text.title || "未命名作品"}</h1>
          <span className="badge">{workStatuses[work.status]}</span>
        </div>
        <div className="cluster">
          {work.status !== "published" && (
            <button onClick={() => switchPreview("work")}>预览拟发布内容</button>
          )}
          {detail.texts.some((row) => row.slot === "public") && (
            <button onClick={() => switchPreview("public")}>查看公开版</button>
          )}
        </div>
      </div>
      <div ref={noticeRef} aria-live="polite">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {message && <p className="success">{message}</p>}
      </div>
      <section className="panel">
        <h2>
          原文与替代文本{" "}
          {hasTextDraft && <span className="badge">待修改稿</span>}
        </h2>
        <label>
          标题
          <input
            value={text.title}
            maxLength={250}
            onChange={(event) => {
              setText({ ...text, title: event.target.value });
              setTextDirty(true);
            }}
          />
        </label>
        <label>
          正文
          <textarea
            value={text.body ?? ""}
            rows={5}
            onChange={(event) => {
              setText({ ...text, body: event.target.value });
              setTextDirty(true);
            }}
          />
        </label>
        {images.map((image, index) => (
          <label key={image.id}>
            图片 {index + 1} 的替代文本
            <input
              value={
                text.alt.find((row) => row.imageId === image.id)?.text ?? ""
              }
              onChange={(event) => {
                const value = event.target.value;
                const alt = text.alt.filter((row) => row.imageId !== image.id);
                if (value) alt.push({ imageId: image.id, text: value });
                setText({ ...text, alt });
                setTextDirty(true);
              }}
            />
          </label>
        ))}
        <div className="cluster">
          <button
            disabled={busy || !titleDirty}
            onClick={() =>
              run(async () => {
                await send(`${base}/text`, "PUT", {
                  title: text.title,
                  body: text.body || null,
                  alt: text.alt,
                });
                setTextDirty(false);
              }, "文案待修改稿已保存。")
            }
          >
            保存文案稿
          </button>
        </div>
      </section>
      <section className="panel">
        <h2>
          图片与封面 {hasImageDraft && <span className="badge">待修改稿</span>}
        </h2>
        <form onSubmit={uploadFiles} className="subform stack">
          <ImageFields data={uploadInfo} onChange={setUploadInfo} />
          <label>
            上传图片
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              name="file"
              multiple
              required
            />
          </label>
          <div>
            <button disabled={busy}>上传选中图片</button>
          </div>
        </form>
        {!!images.length && (
          <>
            <div className="stack">
              <h3>图片顺序和封面</h3>
              {set.imageIds.map((imageId, index) => (
                <div className="cluster" key={imageId}>
                  <label>
                    <span>
                      图片 {images.findIndex((row) => row.id === imageId) + 1}
                    </span>
                    <input
                      aria-label={`图片 ${images.findIndex((row) => row.id === imageId) + 1} 设为封面`}
                      name="cover"
                      type="radio"
                      checked={set.coverImageId === imageId}
                      onChange={() =>
                        setArrangement({ ...set, coverImageId: imageId })
                      }
                    />
                  </label>
                  <button
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    上移
                  </button>
                  <button
                    disabled={index + 1 === set.imageIds.length}
                    onClick={() => move(index, 1)}
                  >
                    下移
                  </button>
                  <button
                    onClick={() =>
                      setArrangement({
                        coverImageId:
                          set.coverImageId === imageId
                            ? null
                            : set.coverImageId,
                        imageIds: set.imageIds.filter((id) => id !== imageId),
                      })
                    }
                  >
                    从编排移除
                  </button>
                </div>
              ))}
              <div className="cluster">
                <select
                  value=""
                  aria-label="加入已有图片"
                  onChange={(event) => {
                    if (event.target.value)
                      setArrangement({
                        ...set,
                        imageIds: [...set.imageIds, event.target.value],
                      });
                  }}
                >
                  <option value="">加入已有图片</option>
                  {images.map(
                    (image, index) =>
                      !set.imageIds.includes(image.id) && (
                        <option key={image.id} value={image.id}>
                          图片 {index + 1}
                        </option>
                      ),
                  )}
                </select>
                <button
                  disabled={busy || !setDirty}
                  onClick={() =>
                    run(async () => {
                      await send(`${base}/image-set`, "PUT", {
                        imageIds: set.imageIds,
                        coverImageId: set.coverImageId,
                      });
                      setSetDirty(false);
                    }, "图片待修改稿已保存。")
                  }
                >
                  保存图片编排
                </button>
              </div>
            </div>
            {images.map((image) => (
              <ImageEditor
                key={image.id}
                image={image}
                base={base}
                run={run}
                disabled={busy}
              />
            ))}
          </>
        )}
      </section>
      <WorkAssociations
        initialTags={detail.tagIds}
        initialLinks={detail.products}
        tags={tags}
        products={products}
        images={images}
        locked={work.status === "published"}
        base={base}
        run={run}
        busy={busy}
        onDirty={setLinksDirty}
      />
      <section className="panel">
        <h2>审核与发布</h2>
        {work.status === "paused" && (
          <p className="notice">
            恢复前须重新审核整套作品。若因图片失去公开资格而暂停，
            请先逐张重新审核本次拟公开的图片。
          </p>
        )}
        {anyDirty && <p className="notice">请先保存更改。</p>}
        {work.firstPublishedAt && (
          <p>
            首次发布时间{" "}
            <time dateTime={work.firstPublishedAt}>
              {new Date(work.firstPublishedAt).toLocaleString()}
            </time>
          </p>
        )}
        {work.status === "published" ? (
          <>
            {(["text", "images"] as const).map((target) => {
              const hasDraft = target === "text" ? hasTextDraft : hasImageDraft;
              const name = target === "text" ? "文案稿" : "图片稿";
              return (
                hasDraft && (
                  <div className="cluster" key={target}>
                    <button onClick={() => switchPreview(target)}>
                      预览{name}
                    </button>
                    <button
                      disabled={busy || anyDirty}
                      onClick={() =>
                        run(
                          () =>
                            send(`${base}/review`, "POST", {
                              target,
                              result: "approved",
                            }),
                          `${name}审核通过。`,
                        )
                      }
                    >
                      通过{name}
                    </button>
                    <button
                      disabled={busy || anyDirty}
                      onClick={() =>
                        run(
                          () =>
                            send(`${base}/review`, "POST", {
                              target,
                              result: "rejected",
                            }),
                          `已记录${name}审核不通过。`,
                        )
                      }
                    >
                      拒绝{name}
                    </button>
                    <button
                      className="primary"
                      disabled={busy || anyDirty}
                      onClick={() =>
                        run(
                          () => send(`${base}/publish`, "POST", { target }),
                          `${name}已发布。`,
                        )
                      }
                    >
                      发布{name}
                    </button>
                  </div>
                )
              );
            })}
            <div>
              <button
                className="danger"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "暂停后，访客将无法访问此作品及展示图。确认暂停？",
                    )
                  )
                    void run(
                      () => send(`${base}/pause`, "POST"),
                      "作品已暂停。",
                    );
                }}
              >
                暂停发布
              </button>
            </div>
          </>
        ) : (
          <div className="cluster">
            <button
              disabled={busy || anyDirty}
              onClick={() =>
                run(
                  () =>
                    send(`${base}/review`, "POST", {
                      target: "work",
                      result: "approved",
                    }),
                  "整套作品审核通过。",
                )
              }
            >
              通过整套作品
            </button>
            <button
              disabled={busy || anyDirty}
              onClick={() =>
                run(
                  () =>
                    send(`${base}/review`, "POST", {
                      target: "work",
                      result: "rejected",
                    }),
                  "已记录作品审核不通过。",
                )
              }
            >
              拒绝整套作品
            </button>
            <button
              className="primary"
              disabled={busy || anyDirty}
              onClick={() =>
                run(
                  () => send(`${base}/publish`, "POST", { target: "work" }),
                  "作品已发布。",
                )
              }
            >
              {restoreOrPublish}
            </button>
          </div>
        )}
      </section>
      <dialog
        ref={preview}
        className="preview"
        onClose={() => setPreviewTarget(null)}
      >
        <div className="heading">
          <strong>{previewTarget && previewTitles[previewTarget]}</strong>
          <button onClick={() => preview.current?.close()}>关闭预览</button>
        </div>
        {previewTarget && (
          <article>
            <h2>{visibleText?.title || "未命名作品"}</h2>
            {visibleText?.body && <p>{visibleText.body}</p>}
            {visibleSet?.imageIds.map((imageId) => (
              <figure key={imageId}>
                <img
                  loading="lazy"
                  src={`/api/admin${base}/images/${imageId}/original`}
                  alt={
                    visibleText?.alt.find((row) => row.imageId === imageId)
                      ?.text ?? ""
                  }
                />
                {visibleSet.coverImageId === imageId && (
                  <figcaption>封面</figcaption>
                )}
              </figure>
            ))}
          </article>
        )}
      </dialog>
    </>
  );
}
