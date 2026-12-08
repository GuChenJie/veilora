import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { Database, type Transaction } from "../database/database.module";
import {
  alts,
  imageProducts,
  imageSetItems,
  images,
  imageSets,
  derivatives,
  operations,
  products,
  workProducts,
  works,
  workStats,
  workTags,
  workTexts,
  variants,
} from "../database/schema";
import { TagsService } from "../tags/tags.service";
import type { imageDto, linkDto, setDto, textDto } from "./dto/work.dto";
import { MediaService } from "./media.service";
import { hasApproval, releaseCandidate, reviewIdentity, type Target } from "./release";

@Injectable()
export class WorkEditorService {
  constructor(
    private readonly database: Database,
    private readonly tags: TagsService,
    private readonly media: MediaService,
  ) {}

  private async locked<T>(
    workId: string,
    callback: (tx: Transaction, work: typeof works.$inferSelect) => Promise<T>,
  ) {
    return this.database.db.transaction(async (tx) => {
      const [work] = await tx
        .select()
        .from(works)
        .where(eq(works.id, workId))
        .for("update");
      if (!work) throw new NotFoundException();
      return callback(tx, work);
    });
  }
  async create(userId: string) {
    const [work] = await this.database.db
      .insert(works)
      .values({ publisherUserId: userId })
      .returning({ id: works.id });
    return work;
  }
  async list() {
    return this.database.db
      .select({
        id: works.id,
        status: works.status,
        firstPublishedAt: works.firstPublishedAt,
        title: sql<string>`coalesce((select title from work_text where work_id = ${works.id} and slot = 'draft'), (select title from work_text where work_id = ${works.id} and slot = 'public'), '')`,
        detailViews: sql<number>`coalesce(${workStats.detailViews}, 0)`.mapWith(
          Number,
        ),
        recommendationClicks:
          sql<number>`coalesce(${workStats.recommendationClicks}, 0)`.mapWith(
            Number,
          ),
      })
      .from(works)
      .leftJoin(workStats, eq(works.id, workStats.workId))
      .orderBy(desc(works.createdAt), works.id);
  }
  get(workId: string) {
    return this.locked(workId, async (tx, work) => {
      const texts = await tx
        .select()
        .from(workTexts)
        .where(eq(workTexts.workId, workId));
      const sets = await tx
        .select()
        .from(imageSets)
        .where(eq(imageSets.workId, workId));
      const preview = (target: Target) => {
        const { text, set } = releaseCandidate(target, texts, sets);
        return { textId: text?.id ?? null, setId: set?.id ?? null };
      };
      return {
        work,
        previews: {
          work: preview("work"),
          text: preview("text"),
          images: preview("images"),
        },
        texts: await Promise.all(
          texts.map(async (text) => ({
            ...text,
            alt: await tx
              .select({ imageId: alts.imageId, text: alts.altText })
              .from(alts)
              .where(eq(alts.textId, text.id)),
          })),
        ),
        sets: await Promise.all(
          sets.map(async (set) => ({
            ...set,
            imageIds: await this.setIds(tx, set.id),
          })),
        ),
        images: await tx
          .select({
            id: images.id,
            source: images.source,
            rights: images.rights,
            sourceReference: images.sourceReference,
            eligibility: images.eligibility,
          })
          .from(images)
          .where(eq(images.workId, workId))
          .orderBy(images.createdAt),
        tagIds: (
          await tx
            .select({ id: workTags.tagId })
            .from(workTags)
            .where(eq(workTags.workId, workId))
        ).map((row) => row.id),
        products: await Promise.all(
          (
            await tx
              .select()
              .from(workProducts)
              .where(eq(workProducts.workId, workId))
          ).map(async (link) => ({
            productId: link.productId,
            purpose: link.purpose,
            images: await tx
              .select({
                imageId: imageProducts.imageId,
                variantId: imageProducts.variantId,
              })
              .from(imageProducts)
              .where(eq(imageProducts.workProductId, link.id)),
          })),
        ),
      };
    });
  }
  private async setIds(tx: Transaction, setId: string) {
    return (
      await tx
        .select({ id: imageSetItems.imageId })
        .from(imageSetItems)
        .where(eq(imageSetItems.setId, setId))
        .orderBy(imageSetItems.position)
    ).map((row) => row.id);
  }
  private async assertImages(tx: Transaction, workId: string, ids: string[]) {
    if (!ids.length) return;
    const rows = await tx
      .select({ id: images.id })
      .from(images)
      .where(and(eq(images.workId, workId), inArray(images.id, ids)));
    if (rows.length !== ids.length)
      throw new BadRequestException(
        "Select distinct images belonging to this work",
      );
  }
  saveText(workId: string, data: z.infer<typeof textDto>) {
    return this.locked(workId, async (tx) => {
      await this.assertImages(
        tx,
        workId,
        data.alt.map((item) => item.imageId),
      );
      const [text] = await tx
        .insert(workTexts)
        .values({ workId, slot: "draft", title: data.title, body: data.body })
        .onConflictDoUpdate({
          target: [workTexts.workId, workTexts.slot],
          set: {
            title: data.title,
            body: data.body,
            revision: sql`${workTexts.revision} + 1`,
          },
        })
        .returning();
      await tx.delete(alts).where(eq(alts.textId, text.id));
      if (data.alt.length)
        await tx
          .insert(alts)
          .values(
            data.alt.map((item) => ({
              workId,
              textId: text.id,
              imageId: item.imageId,
              altText: item.text,
            })),
          );
    });
  }
  saveSet(workId: string, data: z.infer<typeof setDto>) {
    return this.locked(workId, async (tx) => {
      await this.assertImages(tx, workId, data.imageIds);
      if (data.coverImageId && !data.imageIds.includes(data.coverImageId))
        throw new BadRequestException("Cover must belong to the image set");
      const [set] = await tx
        .insert(imageSets)
        .values({ workId, slot: "draft", coverImageId: data.coverImageId })
        .onConflictDoUpdate({
          target: [imageSets.workId, imageSets.slot],
          set: {
            coverImageId: data.coverImageId,
            revision: sql`${imageSets.revision} + 1`,
          },
        })
        .returning();
      await tx.delete(imageSetItems).where(eq(imageSetItems.setId, set.id));
      if (data.imageIds.length)
        await tx
          .insert(imageSetItems)
          .values(
            data.imageIds.map((imageId, position) => ({
              workId,
              imageId,
              position,
              setId: set.id,
            })),
          );
    });
  }
  async upload(
    workId: string,
    bytes: Buffer | undefined,
    data: z.infer<typeof imageDto>,
  ) {
    const { outputs, ...image } = await this.media.prepare(bytes);
    try {
      return await this.locked(workId, async (tx) => {
        await tx.insert(images).values({ ...image, ...data, workId });
        await tx.insert(derivatives).values(outputs);
        return { id: image.id };
      });
    } catch (error) {
      await this.media.discard(image.id);
      throw error;
    }
  }
  async original(workId: string, imageId: string) {
    const [image] = await this.database.db
      .select()
      .from(images)
      .where(and(eq(images.id, imageId), eq(images.workId, workId)));
    if (!image) throw new NotFoundException();
    return this.media.stream(image.originalKey, image.mime);
  }
  private async affectImage(
    tx: Transaction,
    work: typeof works.$inferSelect,
    imageId: string,
    reason: string,
    revoke: boolean,
  ) {
    const affected = await tx
      .select({ id: imageSets.id, slot: imageSets.slot })
      .from(imageSets)
      .innerJoin(imageSetItems, eq(imageSetItems.setId, imageSets.id))
      .where(eq(imageSetItems.imageId, imageId));
    if (affected.length)
      await tx
        .update(imageSets)
        .set({ revision: sql`${imageSets.revision} + 1` })
        .where(
          inArray(
            imageSets.id,
            affected.map((row) => row.id),
          ),
        );
    if (revoke) {
      await tx
        .update(images)
        .set({ publicKey: null })
        .where(eq(images.id, imageId));
      if (affected.some((row) => row.slot === "public")) {
        const reviewCycle = work.reviewCycle + 1;
        await tx
          .update(works)
          .set({ status: "paused", reviewCycle })
          .where(eq(works.id, work.id));
        await tx
          .insert(operations)
          .values({
            workId: work.id,
            imageId,
            action: "pause",
            target: "work",
            result: "success",
            reason,
            reviewCycle,
          });
      }
    }
  }
  updateImage(workId: string, imageId: string, data: z.infer<typeof imageDto>) {
    return this.locked(workId, async (tx, work) => {
      const [current] = await tx
        .select()
        .from(images)
        .where(and(eq(images.workId, workId), eq(images.id, imageId)));
      if (!current) throw new NotFoundException();
      if (
        current.source === data.source &&
        current.rights === data.rights &&
        current.sourceReference === data.sourceReference
      )
        return;
      if ((current.source === "ai") !== (data.source === "ai")) {
        const [placement] = await tx
          .select({ id: imageProducts.imageId })
          .from(imageProducts)
          .where(eq(imageProducts.imageId, imageId))
          .limit(1);
        if (placement)
          throw new ConflictException(
            "Remove the image product references before changing its AI source",
          );
      }
      await tx
        .update(images)
        .set({ ...data, eligibility: "pending" })
        .where(eq(images.id, imageId));
      await this.affectImage(
        tx,
        work,
        imageId,
        "Image source or authorization changed",
        true,
      );
    });
  }
  reviewImage(
    workId: string,
    imageId: string,
    actorUserId: string,
    result: "approved" | "rejected",
  ) {
    return this.locked(workId, async (tx, work) => {
      const [image] = await tx
        .select()
        .from(images)
        .where(and(eq(images.workId, workId), eq(images.id, imageId)));
      if (!image) throw new NotFoundException();
      if (result === "approved" && image.rights !== "cleared")
        throw new ConflictException(
          "Image authorization must be confirmed first",
        );
      await tx
        .update(images)
        .set({ eligibility: result })
        .where(eq(images.id, imageId));
      await this.affectImage(
        tx,
        work,
        imageId,
        "Image failed review",
        result === "rejected",
      );
      await tx
        .insert(operations)
        .values({
          workId,
          imageId,
          actorUserId,
          action: "review",
          target: "image",
          result,
          reviewCycle: work.reviewCycle,
        });
    });
  }
  private async candidate(tx: Transaction, workId: string, target: Target) {
    const texts = await tx
      .select()
      .from(workTexts)
      .where(eq(workTexts.workId, workId));
    const sets = await tx
      .select()
      .from(imageSets)
      .where(eq(imageSets.workId, workId));
    const { text, set } = releaseCandidate(target, texts, sets);
    const members =
      target !== "text" && set
        ? await tx
            .select({
              id: images.id,
              rights: images.rights,
              eligibility: images.eligibility,
              publicKey: images.publicKey,
            })
            .from(imageSetItems)
            .innerJoin(images, eq(imageSetItems.imageId, images.id))
            .where(eq(imageSetItems.setId, set.id))
        : [];
    return { text, set, members };
  }
  private validateCandidate(
    candidate: Awaited<ReturnType<WorkEditorService["candidate"]>>,
    target: Target,
  ) {
    if (target !== "images" && !candidate.text?.title.trim())
      throw new ConflictException("A title is required");
    if (
      target !== "text" &&
      (!candidate.members.some(
        (image) => image.id === candidate.set?.coverImageId,
      ) ||
        candidate.members.some(
          (image) =>
            image.rights !== "cleared" || image.eligibility !== "approved",
        ))
    ) {
      throw new ConflictException(
        "Choose a cover and approve every selected image",
      );
    }
  }
  review(
    workId: string,
    actorUserId: string,
    target: Target,
    result: "approved" | "rejected",
  ) {
    return this.locked(workId, async (tx, work) => {
      const candidate = await this.candidate(tx, workId, target);
      if (result === "approved") {
        this.validateCandidate(candidate, target);
        if (work.status === "paused" && target === "work") {
          const [pause] = await tx
            .select({
              imageId: operations.imageId,
              cycle: operations.reviewCycle,
            })
            .from(operations)
            .where(
              and(
                eq(operations.workId, workId),
                eq(operations.action, "pause"),
              ),
            )
            .orderBy(desc(operations.id))
            .limit(1);
          if (pause?.imageId) {
            const reviewed = await tx
              .select({ imageId: operations.imageId })
              .from(operations)
              .where(
                and(
                  eq(operations.workId, workId),
                  gte(operations.reviewCycle, pause.cycle),
                  eq(operations.target, "image"),
                  eq(operations.action, "review"),
                  eq(operations.result, "approved"),
                ),
              );
            if (
              candidate.members.some(
                (image) => !reviewed.some((row) => row.imageId === image.id),
              )
            )
              throw new ConflictException(
                "Review every image again before restoring this work",
              );
          }
        }
      }
      await tx
        .insert(operations)
        .values({
          workId,
          actorUserId,
          target,
          action: "review",
          result,
          reviewCycle: work.reviewCycle,
          ...reviewIdentity(target, candidate),
        });
    });
  }
  publish(workId: string, actorUserId: string, target: Target) {
    return this.locked(workId, async (tx, work) => {
      if (work.status !== "published" && target !== "work")
        throw new ConflictException(
          "Review and publish the complete work first",
        );
      if (work.status === "published" && target === "work")
        throw new ConflictException(
          "Publish the text or image draft separately",
        );
      const candidate = await this.candidate(tx, workId, target);
      this.validateCandidate(candidate, target);
      if (
        (target === "text" && candidate.text?.slot !== "draft") ||
        (target === "images" && candidate.set?.slot !== "draft")
      )
        throw new ConflictException("No draft to publish");
      const reviews = await tx
        .select()
        .from(operations)
        .where(
          and(
            eq(operations.workId, workId),
            eq(operations.reviewCycle, work.reviewCycle),
            eq(operations.action, "review"),
          ),
        )
        .orderBy(desc(operations.id));
      if (!hasApproval(target, candidate, reviews))
        throw new ConflictException(
          "Approve the current revision before publishing",
        );
      if (target !== "images" && candidate.text?.slot === "draft") {
        await tx
          .delete(workTexts)
          .where(
            and(eq(workTexts.workId, workId), eq(workTexts.slot, "public")),
          );
        await tx
          .update(workTexts)
          .set({ slot: "public" })
          .where(eq(workTexts.id, candidate.text.id));
      }
      if (target !== "text" && candidate.set) {
        if (candidate.set.slot === "draft") {
          await tx
            .delete(imageSets)
            .where(
              and(eq(imageSets.workId, workId), eq(imageSets.slot, "public")),
            );
          await tx
            .update(imageSets)
            .set({ slot: "public" })
            .where(eq(imageSets.id, candidate.set.id));
        }
        for (const image of candidate.members)
          if (!image.publicKey)
            await tx
              .update(images)
              .set({ publicKey: randomUUID() })
              .where(eq(images.id, image.id));
      }
      await tx
        .update(works)
        .set({
          status: "published",
          firstPublishedAt: work.firstPublishedAt ?? new Date(),
        })
        .where(eq(works.id, workId));
      await tx
        .insert(operations)
        .values({
          workId,
          actorUserId,
          target,
          action: work.status === "paused" ? "restore" : "publish",
          result: "success",
          reviewCycle: work.reviewCycle,
          ...reviewIdentity(target, candidate),
        });
    });
  }
  pause(workId: string, actorUserId: string) {
    return this.locked(workId, async (tx, work) => {
      if (work.status !== "published")
        throw new ConflictException("Only a published work can be paused");
      await tx
        .update(works)
        .set({ status: "paused", reviewCycle: work.reviewCycle + 1 })
        .where(eq(works.id, workId));
      await tx
        .insert(operations)
        .values({
          workId,
          actorUserId,
          target: "work",
          action: "pause",
          result: "success",
          reviewCycle: work.reviewCycle + 1,
        });
    });
  }
  links(workId: string, data: z.infer<typeof linkDto>) {
    return this.locked(workId, async (tx, work) => {
      if (work.status === "published")
        throw new ConflictException(
          "Pause this work before changing tags or product links",
        );
      await this.tags.validate(tx, data.tagIds);
      if (
        new Set(
          data.products.map((item) => `${item.productId}:${item.purpose}`),
        ).size !== data.products.length
      )
        throw new BadRequestException("Duplicate product purpose");
      await tx.delete(workTags).where(eq(workTags.workId, workId));
      if (data.tagIds.length)
        await tx
          .insert(workTags)
          .values(data.tagIds.map((tagId) => ({ workId, tagId })));
      const existing = await tx
        .select({
          productId: workProducts.productId,
          purpose: workProducts.purpose,
        })
        .from(workProducts)
        .where(eq(workProducts.workId, workId));
      await tx.delete(workProducts).where(eq(workProducts.workId, workId));
      for (const row of data.products) {
        const [product] = await tx
          .select()
          .from(products)
          .where(eq(products.id, row.productId))
          .for("update");
        if (
          !product ||
          (product.archivedAt &&
            !existing.some(
              (link) =>
                link.productId === row.productId &&
                link.purpose === row.purpose,
            ))
        ) {
          throw new BadRequestException(
            "Select an active product when adding a new association",
          );
        }
        if (row.images.length && row.purpose === "recommended")
          throw new BadRequestException(
            "Recommended products are work-level only",
          );
        await this.assertImages(
          tx,
          workId,
          row.images.map((item) => item.imageId),
        );
        const [link] = await tx
          .insert(workProducts)
          .values({ workId, productId: row.productId, purpose: row.purpose })
          .returning();
        for (const image of row.images) {
          const [asset] = await tx
            .select({ source: images.source })
            .from(images)
            .where(eq(images.id, image.imageId));
          if ((asset.source === "ai") !== (row.purpose === "ai_reference"))
            throw new BadRequestException(
              "Product purpose must match the image source",
            );
          if (
            image.variantId &&
            !(
              await tx
                .select({ id: variants.id })
                .from(variants)
                .where(
                  and(
                    eq(variants.productId, row.productId),
                    eq(variants.id, image.variantId),
                  ),
                )
            ).length
          )
            throw new BadRequestException(
              "The selected variant belongs to another product",
            );
          await tx
            .insert(imageProducts)
            .values({
              ...image,
              workId,
              workProductId: link.id,
              productId: row.productId,
            });
        }
      }
      // Changing the draft associations invalidates an earlier complete-work review.
      await tx
        .update(works)
        .set({ reviewCycle: work.reviewCycle + 1 })
        .where(eq(works.id, workId));
    });
  }
}
