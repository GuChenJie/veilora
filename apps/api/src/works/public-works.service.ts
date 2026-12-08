import { Injectable, NotFoundException } from "@nestjs/common";
import { and, desc, eq, exists, inArray, isNotNull, ne, sql } from "drizzle-orm";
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
  workStats,
  workTags,
  workTexts,
} from "../database/schema";
import { ProductsService } from "../products/products.service";
import type { eventDto, kindDto } from "./dto/work.dto";
import { MediaService } from "./media.service";

const pageSize = 24;
const published = eq(works.status, "published");
const publicOrder = [desc(works.firstPublishedAt), works.id] as const;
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
      .select({
        id: works.id,
        title: workTexts.title,
        key: images.publicKey,
        alt: alts.altText,
        width: derivatives.width,
        height: derivatives.height,
      })
      .from(works)
      .innerJoin(
        workTexts,
        and(eq(workTexts.workId, works.id), eq(workTexts.slot, "public")),
      )
      .innerJoin(
        imageSets,
        and(eq(imageSets.workId, works.id), eq(imageSets.slot, "public")),
      )
      .innerJoin(images, eq(images.id, imageSets.coverImageId))
      .innerJoin(
        derivatives,
        and(
          eq(derivatives.imageId, images.id),
          eq(derivatives.kind, "thumbnail"),
        ),
      )
      .leftJoin(
        alts,
        and(eq(alts.imageId, images.id), eq(alts.textId, workTexts.id)),
      );
  }
  private card({
    key,
    ...row
  }: Awaited<ReturnType<PublicWorksService["cards"]>>[number]) {
    return { ...row, thumbnail: mediaUrl(key!, "thumbnail") };
  }
  list(page: number, tagId?: string) {
    return this.database.db.transaction(
      async (tx) => {
        const filter = and(
          published,
          tagId
            ? exists(
                tx
                  .select()
                  .from(workTags)
                  .where(
                    and(
                      eq(workTags.workId, works.id),
                      eq(workTags.tagId, tagId),
                    ),
                  ),
              )
            : undefined,
        );
        const [{ total }] = await tx
          .select({ total: sql<number>`count(*)`.mapWith(Number) })
          .from(works)
          .where(filter);
        const cards = await this.cards(tx)
          .where(filter)
          .orderBy(...publicOrder)
          .offset((page - 1) * pageSize)
          .limit(pageSize);
        return {
          items: cards.map((row) => this.card(row)),
          page,
          pageCount: Math.max(1, Math.ceil(total / pageSize)),
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }
  private async recommendations(tx: Transaction, id: string) {
    const matching = exists(
      tx
        .select({ id: workTags.workId })
        .from(workTags)
        .where(
          and(
            eq(workTags.workId, works.id),
            inArray(
              workTags.tagId,
              tx
                .select({ id: workTags.tagId })
                .from(workTags)
                .where(eq(workTags.workId, id)),
            ),
          ),
        ),
    );
    const rows = await this.cards(tx)
      .where(and(published, ne(works.id, id)))
      .orderBy(desc(matching), ...publicOrder)
      .limit(6);
    return rows.map((row) => this.card(row));
  }
  async detail(id: string) {
    return this.database.db.transaction(
      async (tx) => {
        const [work] = await tx
          .select({
            id: works.id,
            firstPublishedAt: works.firstPublishedAt,
            publisher: users.publicName,
            title: workTexts.title,
            body: workTexts.body,
            textId: workTexts.id,
            setId: imageSets.id,
          })
          .from(works)
          .innerJoin(users, eq(users.id, works.publisherUserId))
          .innerJoin(
            workTexts,
            and(eq(workTexts.workId, id), eq(workTexts.slot, "public")),
          )
          .innerJoin(
            imageSets,
            and(eq(imageSets.workId, id), eq(imageSets.slot, "public")),
          )
          .where(and(eq(works.id, id), published));
        if (!work) throw new NotFoundException();
        const items = await tx
          .select({
            id: images.id,
            publicKey: images.publicKey,
            source: images.source,
            width: derivatives.width,
            height: derivatives.height,
            alt: alts.altText,
          })
          .from(imageSetItems)
          .innerJoin(images, eq(images.id, imageSetItems.imageId))
          .innerJoin(
            derivatives,
            and(
              eq(derivatives.imageId, images.id),
              eq(derivatives.kind, "regular"),
            ),
          )
          .leftJoin(
            alts,
            and(eq(alts.imageId, images.id), eq(alts.textId, work.textId)),
          )
          .where(eq(imageSetItems.setId, work.setId))
          .orderBy(imageSetItems.position);
        const tagRows = await tx
          .select({
            id: tags.id,
            locale: tagLabels.locale,
            label: tagLabels.label,
          })
          .from(workTags)
          .innerJoin(tags, eq(tags.id, workTags.tagId))
          .leftJoin(tagLabels, eq(tagLabels.tagId, tags.id))
          .where(eq(workTags.workId, id))
          .orderBy(tags.code);
        const labels = new Map<string, Record<string, string>>();
        for (const tag of tagRows) {
          const row = labels.get(tag.id) ?? {};
          if (tag.locale && tag.label) row[tag.locale] = tag.label;
          labels.set(tag.id, row);
        }
        const links = (
          await tx
            .select({
              linkId: workProducts.id,
              productId: workProducts.productId,
              purpose: workProducts.purpose,
              archivedAt: products.archivedAt,
            })
            .from(workProducts)
            .innerJoin(products, eq(products.id, workProducts.productId))
            .where(eq(workProducts.workId, id))
            .orderBy(
              products.brandId,
              products.modelNumber,
              workProducts.purpose,
            )
        ).filter((row) => !row.archivedAt || row.purpose !== "recommended");
        const linked = await Promise.all(
          [...new Set(links.map((row) => row.productId))].map((productId) =>
            this.productsService.publicRecord(tx, productId),
          ),
        );
        const placements = await tx
          .select()
          .from(imageProducts)
          .where(eq(imageProducts.workId, id));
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
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }
  async stream(key: string, kind: z.infer<typeof kindDto>) {
    const [file] = await this.database.db
      .select({ key: derivatives.storageKey, mime: derivatives.mime })
      .from(images)
      .innerJoin(works, eq(works.id, images.workId))
      .innerJoin(imageSetItems, eq(imageSetItems.imageId, images.id))
      .innerJoin(
        imageSets,
        and(
          eq(imageSets.id, imageSetItems.setId),
          eq(imageSets.slot, "public"),
        ),
      )
      .innerJoin(
        derivatives,
        and(eq(derivatives.imageId, images.id), eq(derivatives.kind, kind)),
      )
      .where(
        and(
          eq(images.publicKey, key),
          eq(images.rights, "cleared"),
          eq(images.eligibility, "approved"),
          published,
        ),
      );
    if (!file) throw new NotFoundException();
    return this.media.stream(file.key, file.mime);
  }
  sitemap() {
    return this.database.db
      .select({ id: works.id })
      .from(works)
      .where(published)
      .orderBy(...publicOrder);
  }
  async event(id: string, event: z.infer<typeof eventDto>, userAgent: string) {
    if (
      /bot|crawl|spider|preview|slack|discord|facebookexternalhit|whatsapp|telegram|twitterbot/i.test(
        userAgent,
      )
    )
      return;
    await this.database.db.transaction(async (tx) => {
      const [work] = await tx
        .select({ id: works.id })
        .from(works)
        .where(and(eq(works.id, id), published))
        .for("share");
      if (!work) throw new NotFoundException();
      if (event.type === "recommendation") {
        // A visitor can click a card after its destination has been paused.
        const [target] = await tx
          .select({ id: works.id })
          .from(works)
          .where(
            and(
              eq(works.id, event.targetId),
              ne(works.id, work.id),
              isNotNull(works.firstPublishedAt),
            ),
          );
        if (!target) return;
      }
      const column =
        event.type === "view" ? "detailViews" : "recommendationClicks";
      await tx
        .insert(workStats)
        .values({ workId: id, [column]: 1 })
        .onConflictDoUpdate({
          target: workStats.workId,
          set: { [column]: sql`${workStats[column]} + 1` },
        });
    });
  }
}
