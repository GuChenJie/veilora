import { Not, IsNull } from "typeorm";
import { Injectable, NotFoundException } from "@nestjs/common";
import type { z } from "zod";
import { Database, type Transaction } from "../database/database.module";
import {
  alts,
  derivatives,
  imageProducts,
  imageSetItems,
  images,
  imageSets,
  products,
  tagLabels,
  tags,
  users,
  workProducts,
  works,
  workTags,
  workTexts,
} from "../database/entities";
import { ProductsService } from "../products/products.service";
import type { eventDto, kindDto } from "./dto/work.dto";
import { MediaService } from "./media.service";

const pageSize = 24;
const published = "works.status = 'published'";
interface CardRow {
  id: string;
  title: string;
  key: string | null;
  alt: string | null;
  width: number;
  height: number;
}
const mediaUrl = (key: string, type: "thumbnail" | "regular" | "large") =>
  `/api/public/media/${key}/${type}`;

@Injectable()
export class PublicWorksService {
  constructor(
    private readonly database: Database,
    private readonly productsService: ProductsService,
    private readonly media: MediaService,
  ) {}

  private cards(tx: Transaction) {
    return tx
      .getRepository(works)
      .createQueryBuilder("works")
      .select("works.id", "id")
      .addSelect("workTexts.title", "title")
      .addSelect("images.publicKey", "key")
      .addSelect("alts.altText", "alt")
      .addSelect("derivatives.width", "width")
      .addSelect("derivatives.height", "height")
      .innerJoin(
        workTexts.options.name,
        "workTexts",
        "workTexts.workId = works.id AND workTexts.slot = 'public'",
      )
      .innerJoin(
        imageSets.options.name,
        "imageSets",
        "imageSets.workId = works.id AND imageSets.slot = 'public'",
      )
      .innerJoin(
        images.options.name,
        "images",
        "images.id = imageSets.coverImageId",
      )
      .innerJoin(
        derivatives.options.name,
        "derivatives",
        "derivatives.imageId = images.id AND derivatives.kind = 'thumbnail'",
      )
      .leftJoin(
        alts.options.name,
        "alts",
        "(alts.imageId = images.id AND alts.textId = workTexts.id)",
      )
      .where(published)
      .orderBy("works.firstPublishedAt", "DESC")
      .addOrderBy("works.id", "ASC");
  }
  private card({ key, ...row }: CardRow) {
    return { ...row, thumbnail: mediaUrl(key!, "thumbnail") };
  }
  list(page: number, tagId?: string) {
    return this.database.read(async (tx) => {
      const count = tx
        .getRepository(works)
        .createQueryBuilder("works")
        .where(published);
      const cards = this.cards(tx);
      if (tagId) {
        const filter = tx
          .getRepository(workTags)
          .createQueryBuilder("workTags")
          .select("1")
          .where("workTags.workId = works.id AND workTags.tagId = :tagId");
        count.andWhere(`EXISTS (${filter.getQuery()})`, { tagId });
        cards.andWhere(`EXISTS (${filter.getQuery()})`, { tagId });
      }
      const total = await count.getCount();
      const rows = await cards
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany<CardRow>();
      return {
        items: rows.map((row) => this.card(row)),
        page,
        pageCount: Math.max(1, Math.ceil(total / pageSize)),
      };
    });
  }
  private async recommendations(tx: Transaction, id: string) {
    const matching = tx
      .getRepository(workTags)
      .createQueryBuilder("candidateTag")
      .select("1")
      .innerJoin(
        workTags.options.name,
        "sourceTag",
        "sourceTag.tagId = candidateTag.tagId",
      )
      .where("candidateTag.workId = works.id AND sourceTag.workId = :id");
    const rows = await this.cards(tx)
      .andWhere("works.id <> :id", { id })
      .orderBy(`EXISTS (${matching.getQuery()})`, "DESC")
      .addOrderBy("works.firstPublishedAt", "DESC")
      .addOrderBy("works.id", "ASC")
      .limit(6)
      .getRawMany<CardRow>();
    return rows.map((row) => this.card(row));
  }
  async detail(id: string) {
    return this.database.read(async (tx) => {
      const work = await tx
        .getRepository(works)
        .createQueryBuilder("works")
        .select("works.id", "id")
        .addSelect("works.firstPublishedAt", "firstPublishedAt")
        .addSelect("users.publicName", "publisher")
        .addSelect("workTexts.title", "title")
        .addSelect("workTexts.body", "body")
        .addSelect("workTexts.id", "textId")
        .addSelect("imageSets.id", "setId")
        .innerJoin(
          users.options.name,
          "users",
          "users.id = works.publisherUserId",
        )
        .innerJoin(
          workTexts.options.name,
          "workTexts",
          "workTexts.workId = works.id AND workTexts.slot = 'public'",
        )
        .innerJoin(
          imageSets.options.name,
          "imageSets",
          "imageSets.workId = works.id AND imageSets.slot = 'public'",
        )
        .where(published)
        .andWhere("works.id = :id", { id })
        .getRawOne<{
          id: string;
          firstPublishedAt: Date;
          publisher: string;
          title: string;
          body: string | null;
          textId: string;
          setId: string;
        }>();
      if (!work) throw new NotFoundException();
      const items = await tx
        .getRepository(imageSetItems)
        .createQueryBuilder("imageSetItems")
        .select("images.id", "id")
        .addSelect("images.publicKey", "publicKey")
        .addSelect("images.source", "source")
        .addSelect("derivatives.width", "width")
        .addSelect("derivatives.height", "height")
        .addSelect("alts.altText", "alt")
        .innerJoin(
          images.options.name,
          "images",
          "images.id = imageSetItems.imageId",
        )
        .innerJoin(
          derivatives.options.name,
          "derivatives",
          "derivatives.imageId = images.id AND derivatives.kind = 'regular'",
        )
        .leftJoin(
          alts.options.name,
          "alts",
          "alts.imageId = images.id AND alts.textId = :textId",
          { textId: work.textId },
        )
        .where("imageSetItems.setId = :setId", { setId: work.setId })
        .orderBy("imageSetItems.position", "ASC")
        .getRawMany<{
          id: string;
          publicKey: string | null;
          source:
            | "original"
            | "licensed"
            | "brand"
            | "external"
            | "submission"
            | "ai";
          width: number;
          height: number;
          alt: string | null;
        }>();
      const tagRows = await tx
        .getRepository(workTags)
        .createQueryBuilder("workTags")
        .select("tags.id", "id")
        .addSelect("tagLabels.locale", "locale")
        .addSelect("tagLabels.label", "label")
        .innerJoin(tags.options.name, "tags", "tags.id = workTags.tagId")
        .leftJoin(
          tagLabels.options.name,
          "tagLabels",
          "tagLabels.tagId = tags.id",
        )
        .where("workTags.workId = :id")
        .setParameters({ id })
        .orderBy("tags.code", "ASC")
        .getRawMany<{
          id: string;
          locale: string | null;
          label: string | null;
        }>();
      const labels = new Map<string, Record<string, string>>();
      for (const tag of tagRows) {
        const row = labels.get(tag.id) ?? {};
        if (tag.locale && tag.label) row[tag.locale] = tag.label;
        labels.set(tag.id, row);
      }
      const links = (
        await tx
          .getRepository(workProducts)
          .createQueryBuilder("workProducts")
          .select("workProducts.id", "linkId")
          .addSelect("workProducts.productId", "productId")
          .addSelect("workProducts.purpose", "purpose")
          .addSelect("products.archivedAt", "archivedAt")
          .innerJoin(
            products.options.name,
            "products",
            "products.id = workProducts.productId",
          )
          .where("workProducts.workId = :id")
          .setParameters({ id })
          .orderBy("products.brandId", "ASC")
          .addOrderBy("products.modelNumber", "ASC")
          .addOrderBy("workProducts.purpose", "ASC")
          .getRawMany<{
            linkId: string;
            productId: string;
            purpose: "worn" | "ai_reference" | "recommended";
            archivedAt: Date | null;
          }>()
      ).filter((row) => !row.archivedAt || row.purpose !== "recommended");
      const linked = await Promise.all(
        [...new Set(links.map((row) => row.productId))].map((productId) =>
          this.productsService.publicRecord(tx, productId),
        ),
      );
      const placements = await tx
        .getRepository(imageProducts)
        .findBy({ workId: id });
      return {
        id: work.id,
        publisher: work.publisher,
        title: work.title,
        body: work.body,
        firstPublishedAt: work.firstPublishedAt,
        tags: [...labels].map(([id, labels]) => ({ id, labels })),
        hasAi: items.some((item) => item.source === "ai"),
        products: linked,
        images: items.map((item) => ({
          id: item.id,
          regular: mediaUrl(item.publicKey!, "regular"),
          large: mediaUrl(item.publicKey!, "large"),
          width: item.width,
          height: item.height,
          alt: item.alt,
          products: placements
            .filter((row) => row.imageId === item.id)
            .flatMap((row) => {
              const link = links.find(
                (link) => link.linkId === row.workProductId,
              );
              return link
                ? [
                    {
                      productId: link.productId,
                      purpose: link.purpose,
                      variantId: row.variantId,
                    },
                  ]
                : [];
            }),
        })),
        recommendations: await this.recommendations(tx, id),
      };
    });
  }
  async stream(key: string, kind: z.infer<typeof kindDto>) {
    const file = await this.database.manager
      .getRepository(images)
      .createQueryBuilder("images")
      .select("derivatives.storageKey", "key")
      .addSelect("derivatives.mime", "mime")
      .innerJoin(works.options.name, "works", "works.id = images.workId")
      .innerJoin(
        imageSetItems.options.name,
        "imageSetItems",
        "imageSetItems.imageId = images.id",
      )
      .innerJoin(
        imageSets.options.name,
        "imageSets",
        "imageSets.id = imageSetItems.setId AND imageSets.slot = 'public'",
      )
      .innerJoin(
        derivatives.options.name,
        "derivatives",
        "derivatives.imageId = images.id AND derivatives.kind = :kind",
        { kind },
      )
      .where(published)
      .andWhere(
        "images.publicKey = :key AND images.rights = 'cleared' AND images.eligibility = 'approved'",
        { key },
      )
      .getRawOne<{ key: string; mime: string }>();
    if (!file) throw new NotFoundException();
    return this.media.stream(file.key, file.mime);
  }
  sitemap() {
    return this.database.manager.getRepository(works).find({
      select: ["id"],
      where: { status: "published" },
      order: { firstPublishedAt: "DESC", id: "ASC" },
    });
  }
  async event(id: string, event: z.infer<typeof eventDto>, userAgent: string) {
    if (
      /bot|crawl|spider|preview|slack|discord|facebookexternalhit|whatsapp|telegram|twitterbot/i.test(
        userAgent,
      )
    )
      return;
    await this.database.manager.transaction(async (tx) => {
      const work = await tx.getRepository(works).findOne({
        select: ["id"],
        where: { id, status: "published" },
        lock: { mode: "pessimistic_read" },
      });
      if (!work) throw new NotFoundException();
      if (event.type === "recommendation") {
        // A visitor can click a card after its destination has been paused.
        if (
          event.targetId === work.id ||
          !(await tx
            .getRepository(works)
            .existsBy({ id: event.targetId, firstPublishedAt: Not(IsNull()) }))
        )
          return;
      }
      // The column name is selected from two fixed identifiers, never request input.
      const column =
        event.type === "view"
          ? "detail_view_count"
          : "recommendation_click_count";
      await tx.sql`INSERT INTO work_stats (work_id, ${() => column}) VALUES (${id}, 1)
        ON CONFLICT (work_id) DO UPDATE SET ${() => column} = work_stats.${() => column} + 1`;
    });
  }
}
