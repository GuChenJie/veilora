"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import ConfirmDialog, {
  type Confirmation,
} from "@/components/common/confirm-dialog";
import ComponentCard from "@/components/common/component-card";
import PageBreadcrumb from "@/components/common/page-breadcrumb";

import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  api,
  ApiError,
  send,
  workStatuses,
  type ProductSummary,
  type Tag,
  type WorkStatus,
} from "@/api";
import WorkAssociations, { type WorkLink } from "./work-associations";

const sources = {
  original: "ownPhotography",
  licensed: "licensedMaterial",
  brand: "providedByBrandOrSupplier",
  external: "thirdpartySource",
  submission: "userSubmission",
  ai: "aigenerated",
} as const;
const rights = {
  unknown: "unconfirmed",
  cleared: "approvedForPublicUse",
  denied: "notPermittedForPublicUse",
} as const;
const eligibility = {
  pending: "pendingReview",
  approved: "approved",
  rejected: "rejected",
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
  work: "proposedPublicationPreview",
  text: "textDraftPublicationPreview",
  images: "imageDraftPublicationPreview",
  public: "currentPublicVersion",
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
  const t = useTranslations("works");
  return (
    <div className="form-grid">
      <label>
        {t("source")}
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
              {t(label)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("permission")}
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
              {t(label)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("sourceUrlOrNotes")}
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
  const t = useTranslations("works");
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
        {/* eslint-disable-next-line @next/next/no-img-element -- Keep original media behind the session API, without the image optimizer. */}
        <img
          loading="lazy"
          alt={t("privateOriginalImage")}
          src={`/api/admin${path}/original`}
        />
      </a>
      <div className="stack">
        <p>
          <span className="badge">{t(eligibility[image.eligibility])}</span>
        </p>
        <ImageFields data={data} onChange={setData} />
        <div className="cluster">
          <Button
            variant="outline"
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
                t("imageDetailsSaved"),
              )
            }
          >
            {t("saveImageDetails")}
          </Button>
          <Button
            variant="outline"
            type="button"
            disabled={edited || disabled}
            onClick={() =>
              run(
                () => send(`${path}/review`, "POST", { result: "approved" }),
                t("imageApproved"),
              )
            }
          >
            {t("approveImage")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={edited || disabled}
            onClick={() =>
              run(
                () => send(`${path}/review`, "POST", { result: "rejected" }),
                t("rejectionRecorded"),
              )
            }
          >
            {t("rejectImage")}
          </Button>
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
export default function WorkEditor({
  id,
  onClose,
  onMissing,
  onExpired,
}: {
  id: string;
  onClose: () => void;
  onMissing: () => void;
  onExpired: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("works");
  const nav = useTranslations("sidebar");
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
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const noticeRef = useRef<HTMLDivElement>(null);
  const [previewTarget, setPreviewTarget] = useState<Preview | null>(null);
  const [linksDirty, setLinksDirty] = useState(false);
  const restoreOrPublish =
    detail?.work.status === "paused"
      ? t("resumePublication")
      : t("publishWork");
  const load = useCallback(
    () =>
      api<Detail>(base).then((data) => {
        setDetail(data);
        return data;
      }),
    [base],
  );
  const fail = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) onExpired();
      else if (error instanceof ApiError && error.status === 404) onMissing();
      else {
        setError((error as Error).message);
        noticeRef.current?.scrollIntoView({ block: "nearest" });
      }
    },
    [onExpired, onMissing],
  );
  useEffect(() => {
    load()
      .then((data) => {
        setText(pick(data.texts) ?? blankText);
        setSet(pick(data.sets) ?? blankSet);
      })
      .catch(fail);
    api<Tag[]>("/api/public/tags").then(setTags).catch(fail);
    api<ProductSummary[]>("/products").then(setProducts).catch(fail);
  }, [fail, load]);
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
                throw new Error(`${file.name}: ${error.message}`, {
                  cause: error,
                });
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
      t("imageUploadedSaveTheImageArrangement"),
      false,
    );
  }
  if (!detail)
    return (
      <>
        <PageBreadcrumb
          title={t("editWork")}
          parent={{ title: nav("works"), href: "/works" }}
        >
          <Button type="button" variant="outline" onClick={onClose}>
            {t("backToWorks")}
          </Button>
        </PageBreadcrumb>
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : (
          <p>{t("loadingWorks")}</p>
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
  };
  return (
    <>
      <PageBreadcrumb
        title={t("editWork")}
        parent={{ title: nav("works"), href: "/works" }}
      >
        <div className="cluster">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("backToWorks")}
          </Button>
          <span className="badge">{text.title || t("untitledWork")}</span>
          <span className="badge">{t(workStatuses[work.status])}</span>
          {work.status !== "published" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => switchPreview("work")}
            >
              {t("previewProposedContent")}
            </Button>
          )}
          {detail.texts.some((row) => row.slot === "public") && (
            <Button
              type="button"
              variant="outline"
              onClick={() => switchPreview("public")}
            >
              {t("viewPublicVersion")}
            </Button>
          )}
        </div>
      </PageBreadcrumb>
      <div ref={noticeRef} aria-live="polite">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {message && <p className="success">{message}</p>}
      </div>
      <ComponentCard
        title={
          <>
            {t("originalTextAndAltText")}{" "}
            {hasTextDraft && <span className="badge">{t("pendingDraft")}</span>}
          </>
        }
      >
        <label>
          {t("title")}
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
          {t("body")}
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
            {t("image")}
            {index + 1} {t("altTextForImage")}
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
          <Button
            type="button"
            variant="outline"
            disabled={busy || !titleDirty}
            onClick={() =>
              run(async () => {
                await send(`${base}/text`, "PUT", {
                  title: text.title,
                  body: text.body || null,
                  alt: text.alt,
                });
                setTextDirty(false);
              }, t("textDraftSaved"))
            }
          >
            {t("saveTextDraft")}
          </Button>
        </div>
      </ComponentCard>
      <ComponentCard
        title={
          <>
            {t("imagesAndCover")}
            {hasImageDraft && (
              <span className="badge">{t("pendingDraft")}</span>
            )}
          </>
        }
      >
        <form onSubmit={uploadFiles} className="subform stack">
          <ImageFields data={uploadInfo} onChange={setUploadInfo} />
          <label>
            {t("uploadImages")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              name="file"
              multiple
              required
            />
          </label>
          <div>
            <Button type="submit" variant="outline" disabled={busy}>
              {t("uploadSelectedImages")}
            </Button>
          </div>
        </form>
        {!!images.length && (
          <>
            <div className="stack">
              <h3>{t("imageOrderAndCover")}</h3>
              {set.imageIds.map((imageId, index) => (
                <div className="cluster" key={imageId}>
                  <label>
                    <span>
                      {t("image")}
                      {images.findIndex((row) => row.id === imageId) + 1}
                    </span>
                    <input
                      aria-label={t("setImageAsCover", {
                        index:
                          images.findIndex((row) => row.id === imageId) + 1,
                      })}
                      name="cover"
                      type="radio"
                      checked={set.coverImageId === imageId}
                      onChange={() =>
                        setArrangement({ ...set, coverImageId: imageId })
                      }
                    />
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    {t("moveUp")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={index + 1 === set.imageIds.length}
                    onClick={() => move(index, 1)}
                  >
                    {t("moveDown")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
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
                    {t("removeFromArrangement")}
                  </Button>
                </div>
              ))}
              <div className="cluster">
                <select
                  value=""
                  aria-label={t("addExistingImage")}
                  onChange={(event) => {
                    if (event.target.value)
                      setArrangement({
                        ...set,
                        imageIds: [...set.imageIds, event.target.value],
                      });
                  }}
                >
                  <option value="">{t("addExistingImage")}</option>
                  {images.map(
                    (image, index) =>
                      !set.imageIds.includes(image.id) && (
                        <option key={image.id} value={image.id}>
                          {t("image")}
                          {index + 1}
                        </option>
                      ),
                  )}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || !setDirty}
                  onClick={() =>
                    run(async () => {
                      await send(`${base}/image-set`, "PUT", {
                        imageIds: set.imageIds,
                        coverImageId: set.coverImageId,
                      });
                      setSetDirty(false);
                    }, t("imageDraftSaved"))
                  }
                >
                  {t("saveImageArrangement")}
                </Button>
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
      </ComponentCard>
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
      <ComponentCard title={t("reviewAndPublication")}>
        {work.status === "paused" && (
          <p className="notice">{t("reviewTheEntireWorkBeforeResuming")}</p>
        )}
        {anyDirty && <p className="notice">{t("saveYourChangesFirst")}</p>}
        {work.firstPublishedAt && (
          <p>
            {t("firstPublished")}{" "}
            <time dateTime={work.firstPublishedAt}>
              {new Date(work.firstPublishedAt).toLocaleString(locale)}
            </time>
          </p>
        )}
        {work.status === "published" ? (
          <>
            {(["text", "images"] as const).map((target) => {
              const hasDraft = target === "text" ? hasTextDraft : hasImageDraft;
              const name = target === "text" ? t("textDraft") : t("imageDraft");
              return (
                hasDraft && (
                  <div className="cluster" key={target}>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => switchPreview(target)}
                    >
                      {t("previewDraft", { name })}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy || anyDirty}
                      onClick={() =>
                        run(
                          () =>
                            send(`${base}/review`, "POST", {
                              target,
                              result: "approved",
                            }),
                          t("draftApproved", { name }),
                        )
                      }
                    >
                      {t("approveDraft", { name })}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy || anyDirty}
                      onClick={() =>
                        run(
                          () =>
                            send(`${base}/review`, "POST", {
                              target,
                              result: "rejected",
                            }),
                          t("draftRejected", { name }),
                        )
                      }
                    >
                      {t("rejectDraft", { name })}
                    </Button>
                    <Button
                      type="button"
                      variant="default"
                      disabled={busy || anyDirty}
                      onClick={() =>
                        run(
                          () => send(`${base}/publish`, "POST", { target }),
                          t("draftPublished", { name }),
                        )
                      }
                    >
                      {t("publishDraft", { name })}
                    </Button>
                  </div>
                )
              );
            })}
            <div>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() =>
                  setConfirmation({
                    title: t("pausePublication"),
                    description: t("pausingHidesTheWorkAndDisplay"),
                    action: () =>
                      void run(
                        () => send(`${base}/pause`, "POST"),
                        t("workPaused"),
                      ),
                  })
                }
              >
                {t("pausePublication")}
              </Button>
            </div>
          </>
        ) : (
          <div className="cluster">
            <Button
              type="button"
              variant="outline"
              disabled={busy || anyDirty}
              onClick={() =>
                run(
                  () =>
                    send(`${base}/review`, "POST", {
                      target: "work",
                      result: "approved",
                    }),
                  t("entireWorkApproved"),
                )
              }
            >
              {t("approveEntireWork")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || anyDirty}
              onClick={() =>
                run(
                  () =>
                    send(`${base}/review`, "POST", {
                      target: "work",
                      result: "rejected",
                    }),
                  t("workRejectionRecorded"),
                )
              }
            >
              {t("rejectEntireWork")}
            </Button>
            <Button
              type="button"
              variant="default"
              disabled={busy || anyDirty}
              onClick={() =>
                run(
                  () => send(`${base}/publish`, "POST", { target: "work" }),
                  t("workPublished"),
                )
              }
            >
              {restoreOrPublish}
            </Button>
          </div>
        )}
      </ComponentCard>
      <Dialog
        open={previewTarget !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewTarget(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[88dvh] overflow-y-auto sm:max-w-3xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DialogTitle>
              {previewTarget && t(previewTitles[previewTarget])}
            </DialogTitle>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreviewTarget(null)}
            >
              {t("closePreview")}
            </Button>
          </div>
          {previewTarget && (
            <article className="grid gap-4 whitespace-pre-wrap">
              <h2>{visibleText?.title || t("untitledWork")}</h2>
              {visibleText?.body && <p>{visibleText.body}</p>}
              {visibleSet?.imageIds.map((imageId) => (
                <figure key={imageId}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- Keep original media behind the session API, without the image optimizer. */}
                  <img
                    loading="lazy"
                    src={`/api/admin${base}/images/${imageId}/original`}
                    alt={
                      visibleText?.alt.find((row) => row.imageId === imageId)
                        ?.text ?? ""
                    }
                  />
                  {visibleSet.coverImageId === imageId && (
                    <figcaption className="mt-2 text-center text-gray-500 dark:text-gray-400">
                      {t("cover")}
                    </figcaption>
                  )}
                </figure>
              ))}
            </article>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        request={confirmation}
        dismiss={() => setConfirmation(null)}
      />
    </>
  );
}
