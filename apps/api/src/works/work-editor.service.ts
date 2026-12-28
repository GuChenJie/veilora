import { In, MoreThanOrEqual } from "typeorm";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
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
  workProducts,
  works,
  type Work,
  workStats,
  workTags,
  workTexts,
} from "../database/entities";
import { ProductsService } from "../products/products.service";
import { TagsService } from "../tags/tags.service";
import type { imageDto, linkDto, setDto, textDto } from "./dto/work.dto";
import { MediaService } from "./media.service";
import {
  hasApproval,
  releaseCandidate,
  reviewIdentity,
  type Target,
} from "./release";

@Injectable()
export class WorkEditorService {
  constructor(
    private readonly database: Database,
    private readonly tags: TagsService,
    private readonly products: ProductsService,
    private readonly media: MediaService,
  ) {}

  private async locked<T>(
    workId: string,
    callback: (tx: Transaction, work: Work) => Promise<T>,
  ) {
    return this.database.manager.transaction(async (tx) => {
      const [work] = await tx
        .getRepository(works)
        .createQueryBuilder("works")
        .where("works.id = :workId")
        .setParameters({ workId })
        .setLock("pessimistic_write")
        .getMany();
      if (!work) throw new NotFoundException();
      return callback(tx, work);
    });
  }
  async create(userId: string) {
    const result = await this.database.manager
      .getRepository(works)
      .insert({ publisherUserId: userId });
    return { id: result.identifiers[0].id as string };
  }
  async list() {
    return this.database.manager
      .getRepository(works)
      .createQueryBuilder("works")
      .select("works.id", "id")
      .addSelect("works.status", "status")
      .addSelect("works.firstPublishedAt", "firstPublishedAt")
      .addSelect(
        "coalesce((select title from work_text where work_id = works.id and slot = 'draft'), (select title from work_text where work_id = works.id and slot = 'public'), '')",
        "title",
      )
      .addSelect(
        "(coalesce(workStats.detailViews, 0))::double precision",
        "detailViews",
      )
      .addSelect(
        "(coalesce(workStats.recommendationClicks, 0))::double precision",
        "recommendationClicks",
      )
      .leftJoin(
        workStats.options.name,
        "workStats",
        "works.id = workStats.workId",
      )
      .orderBy("works.createdAt", "DESC")
      .addOrderBy("works.id", "ASC")
      .getRawMany<{
        id: string;
        status: "draft" | "published" | "paused";
        firstPublishedAt: Date | null;
        title: string;
        detailViews: number;
        recommendationClicks: number;
      }>();
  }
  get(workId: string) {
    return this.locked(workId, async (tx, work) => {
      const texts = await tx
        .getRepository(workTexts)
        .findBy({ workId: workId });
      const sets = await tx.getRepository(imageSets).findBy({ workId: workId });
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
              .getRepository(alts)
              .createQueryBuilder("alts")
              .select("alts.imageId", "imageId")
              .addSelect("alts.altText", "text")
              .where("alts.textId = :textId", { textId: text.id })
              .getRawMany<{ imageId: string; text: string }>(),
          })),
        ),
        sets: await Promise.all(
          sets.map(async (set) => ({
            ...set,
            imageIds: await this.setIds(tx, set.id),
          })),
        ),
        images: await tx.getRepository(images).find({
          where: { workId: workId },
          select: ["id", "source", "rights", "sourceReference", "eligibility"],
          order: { createdAt: "ASC" },
        }),
        tagIds: (
          await tx
            .getRepository(workTags)
            .createQueryBuilder("workTags")
            .select("workTags.tagId", "id")
            .where("workTags.workId = :workId")
            .setParameters({ workId })
            .getRawMany<{ id: string }>()
        ).map((row) => row.id),
        products: await Promise.all(
          (await tx.getRepository(workProducts).findBy({ workId: workId })).map(
            async (link) => ({
              productId: link.productId,
              purpose: link.purpose,
              images: await tx.getRepository(imageProducts).find({
                where: { workProductId: link.id },
                select: ["imageId", "variantId"],
              }),
            }),
          ),
        ),
      };
    });
  }
  private async setIds(tx: Transaction, setId: string) {
    return (
      await tx
        .getRepository(imageSetItems)
        .createQueryBuilder("imageSetItems")
        .select("imageSetItems.imageId", "id")
        .where("imageSetItems.setId = :setId")
        .setParameters({ setId })
        .orderBy("imageSetItems.position", "ASC")
        .getRawMany<{ id: string }>()
    ).map((row) => row.id);
  }
  private async assertImages(tx: Transaction, workId: string, ids: string[]) {
    if (!ids.length) return;
    const rows = await tx
      .getRepository(images)
      .find({ where: { workId: workId, id: In(ids) }, select: ["id"] });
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
      const [text] = await tx.sql<{ id: string }[]>`
        INSERT INTO work_text (work_id, slot, title, body)
        VALUES (${workId}, 'draft', ${data.title}, ${data.body})
        ON CONFLICT (work_id, slot) DO UPDATE
        SET title = EXCLUDED.title, body = EXCLUDED.body, revision = work_text.revision + 1
        RETURNING id
      `;
      await tx.getRepository(alts).delete({ textId: text.id });
      if (data.alt.length)
        await tx.getRepository(alts).insert(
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
      const [set] = await tx.sql<{ id: string }[]>`
        INSERT INTO work_image_set (work_id, slot, cover_image_id)
        VALUES (${workId}, 'draft', ${data.coverImageId})
        ON CONFLICT (work_id, slot) DO UPDATE
        SET cover_image_id = EXCLUDED.cover_image_id, revision = work_image_set.revision + 1
        RETURNING id
      `;
      await tx.getRepository(imageSetItems).delete({ setId: set.id });
      if (data.imageIds.length)
        await tx.getRepository(imageSetItems).insert(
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
        await tx.getRepository(images).insert({ ...image, ...data, workId });
        await tx.getRepository(derivatives).insert(outputs);
        return { id: image.id };
      });
    } catch (error) {
      await this.media.discard(image.id);
      throw error;
    }
  }
  async original(workId: string, imageId: string) {
    const [image] = await this.database.manager
      .getRepository(images)
      .findBy({ id: imageId, workId: workId });
    if (!image) throw new NotFoundException();
    return this.media.stream(image.originalKey, image.mime);
  }
  private async affectImage(
    tx: Transaction,
    work: Work,
    imageId: string,
    reason: string,
    revoke: boolean,
  ) {
    const affected = await tx
      .getRepository(imageSets)
      .createQueryBuilder("imageSets")
      .select("imageSets.id", "id")
      .addSelect("imageSets.slot", "slot")
      .innerJoin(
        imageSetItems.options.name,
        "imageSetItems",
        "imageSetItems.setId = imageSets.id",
      )
      .where("imageSetItems.imageId = :imageId")
      .setParameters({ imageId })
      .getRawMany<{ id: string; slot: "public" | "draft" }>();
    if (affected.length)
      await tx
        .getRepository(imageSets)
        .update(
          { id: In(affected.map((row) => row.id)) },
          { revision: () => '"revision" + 1' },
        );
    if (revoke) {
      await tx
        .getRepository(images)
        .update({ id: imageId }, { publicKey: null });
      if (affected.some((row) => row.slot === "public"))
        await this.recordPause(tx, work, { imageId, reason });
    }
  }
  updateImage(workId: string, imageId: string, data: z.infer<typeof imageDto>) {
    return this.locked(workId, async (tx, work) => {
      const [current] = await tx
        .getRepository(images)
        .findBy({ workId: workId, id: imageId });
      if (!current) throw new NotFoundException();
      if (
        current.source === data.source &&
        current.rights === data.rights &&
        current.sourceReference === data.sourceReference
      )
        return;
      if ((current.source === "ai") !== (data.source === "ai")) {
        const [placement] = await tx
          .getRepository(imageProducts)
          .createQueryBuilder("imageProducts")
          .select("imageProducts.imageId", "id")
          .where("imageProducts.imageId = :imageId")
          .setParameters({ imageId })
          .limit(1)
          .getRawMany<{ id: string }>();
        if (placement)
          throw new ConflictException(
            "Remove the image product references before changing its AI source",
          );
      }
      await tx
        .getRepository(images)
        .update({ id: imageId }, { ...data, eligibility: "pending" });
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
        .getRepository(images)
        .findBy({ workId: workId, id: imageId });
      if (!image) throw new NotFoundException();
      if (result === "approved" && image.rights !== "cleared")
        throw new ConflictException(
          "Image authorization must be confirmed first",
        );
      await tx
        .getRepository(images)
        .update({ id: imageId }, { eligibility: result });
      await this.affectImage(
        tx,
        work,
        imageId,
        "Image failed review",
        result === "rejected",
      );
      await tx.getRepository(operations).insert({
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
    const texts = await tx.getRepository(workTexts).findBy({ workId: workId });
    const sets = await tx.getRepository(imageSets).findBy({ workId: workId });
    const { text, set } = releaseCandidate(target, texts, sets);
    const members =
      target !== "text" && set
        ? await tx
            .getRepository(imageSetItems)
            .createQueryBuilder("imageSetItems")
            .select("images.id", "id")
            .addSelect("images.rights", "rights")
            .addSelect("images.eligibility", "eligibility")
            .addSelect("images.publicKey", "publicKey")
            .innerJoin(
              images.options.name,
              "images",
              "imageSetItems.imageId = images.id",
            )
            .where("imageSetItems.setId = :setId", { setId: set.id })
            .getRawMany<{
              id: string;
              rights: "unknown" | "cleared" | "denied";
              eligibility: "pending" | "approved" | "rejected";
              publicKey: string | null;
            }>()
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
            .getRepository(operations)
            .createQueryBuilder("operations")
            .select("operations.imageId", "imageId")
            .addSelect("operations.reviewCycle", "cycle")
            .where(
              "operations.workId = :workId AND operations.action = 'pause'",
              { workId },
            )
            .orderBy("operations.id", "DESC")
            .limit(1)
            .getRawMany<{ imageId: string | null; cycle: number }>();
          if (pause?.imageId) {
            const reviewed = await tx.getRepository(operations).find({
              where: {
                workId: workId,
                reviewCycle: MoreThanOrEqual(pause.cycle),
                target: "image",
                action: "review",
                result: "approved",
              },
              select: ["imageId"],
            });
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
      await tx.getRepository(operations).insert({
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
      const reviews = await tx.getRepository(operations).find({
        where: {
          workId: workId,
          reviewCycle: work.reviewCycle,
          action: "review",
        },
        order: { id: "DESC" },
      });
      if (!hasApproval(target, candidate, reviews))
        throw new ConflictException(
          "Approve the current revision before publishing",
        );
      if (target !== "images" && candidate.text?.slot === "draft") {
        await tx
          .getRepository(workTexts)
          .delete({ workId: workId, slot: "public" });
        await tx
          .getRepository(workTexts)
          .update({ id: candidate.text.id }, { slot: "public" });
      }
      if (target !== "text" && candidate.set) {
        if (candidate.set.slot === "draft") {
          await tx
            .getRepository(imageSets)
            .delete({ workId: workId, slot: "public" });
          await tx
            .getRepository(imageSets)
            .update({ id: candidate.set.id }, { slot: "public" });
        }
        for (const image of candidate.members)
          if (!image.publicKey)
            await tx
              .getRepository(images)
              .update({ id: image.id }, { publicKey: randomUUID() });
      }
      await tx.getRepository(works).update(
        { id: workId },
        {
          status: "published",
          firstPublishedAt: work.firstPublishedAt ?? new Date(),
        },
      );
      await tx.getRepository(operations).insert({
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
  private async recordPause(
    tx: Transaction,
    work: Work,
    detail: { actorUserId: string } | { imageId: string; reason: string },
  ) {
    const reviewCycle = work.reviewCycle + 1;
    await tx
      .getRepository(works)
      .update({ id: work.id }, { status: "paused", reviewCycle });
    await tx.getRepository(operations).insert({
      ...detail,
      workId: work.id,
      target: "work",
      action: "pause",
      result: "success",
      reviewCycle,
    });
  }
  pause(workId: string, actorUserId: string) {
    return this.locked(workId, async (tx, work) => {
      if (work.status !== "published")
        throw new ConflictException("Only a published work can be paused");
      await this.recordPause(tx, work, { actorUserId });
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
      await tx.getRepository(workTags).delete({ workId: workId });
      if (data.tagIds.length)
        await tx
          .getRepository(workTags)
          .insert(data.tagIds.map((tagId) => ({ workId, tagId })));
      const existing = await tx
        .getRepository(workProducts)
        .find({ where: { workId: workId }, select: ["productId", "purpose"] });
      await tx.getRepository(workProducts).delete({ workId: workId });
      for (const row of data.products) {
        const alreadyLinked = existing.some(
          (link) =>
            link.productId === row.productId && link.purpose === row.purpose,
        );
        await this.products.requireLinkableProduct(
          tx,
          row.productId,
          alreadyLinked,
        );
        if (row.images.length && row.purpose === "recommended")
          throw new BadRequestException(
            "Recommended products are work-level only",
          );
        await this.assertImages(
          tx,
          workId,
          row.images.map((item) => item.imageId),
        );
        const link = await tx
          .getRepository(workProducts)
          .insert({ workId, productId: row.productId, purpose: row.purpose });
        const workProductId = link.identifiers[0].id as string;
        for (const image of row.images) {
          const [asset] = await tx
            .getRepository(images)
            .find({ where: { id: image.imageId }, select: ["source"] });
          if ((asset.source === "ai") !== (row.purpose === "ai_reference"))
            throw new BadRequestException(
              "Product purpose must match the image source",
            );
          if (image.variantId)
            await this.products.requireProductVariant(
              tx,
              row.productId,
              image.variantId,
            );
          await tx.getRepository(imageProducts).insert({
            ...image,
            workId,
            workProductId,
            productId: row.productId,
          });
        }
      }
      // Changing the draft associations invalidates an earlier complete-work review.
      await tx
        .getRepository(works)
        .update({ id: workId }, { reviewCycle: work.reviewCycle + 1 });
    });
  }
}
