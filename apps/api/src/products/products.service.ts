import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, eq, ilike, inArray, notInArray, or, exists } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { Database, type Transaction } from "../database/database.module";
import {
  brandAliases,
  brands,
  colors,
  fitRanges,
  gussets,
  productDesigns,
  productFibers,
  products,
  productTags,
  sizes,
  variants,
} from "../database/schema";
import { TagsService } from "../tags/tags.service";
import { categoryRows, fiberCodes } from "./catalog";
import type { brandDto, ProductInput } from "./dto/product.dto";
import type { z } from "zod";
import { effectiveGusset, validateProduct } from "./product-rules";

@Injectable()
export class ProductsService {
  constructor(
    private readonly database: Database,
    private readonly tags: TagsService,
  ) {}

  async catalog() {
    const rows = await this.database.db
      .select()
      .from(brands)
      .orderBy(brands.displayName);
    const aliases = await this.database.db
      .select()
      .from(brandAliases)
      .orderBy(brandAliases.alias);
    return {
      categories: categoryRows,
      fibers: fiberCodes,
      brands: rows.map((row) => ({
        ...row,
        aliases: aliases
          .filter((alias) => alias.brandId === row.id)
          .map((alias) => alias.alias),
      })),
    };
  }
  async saveBrand(data: z.infer<typeof brandDto>, id?: string) {
    return this.database.db.transaction(async (tx) => {
      const [brand] = id
        ? await tx
            .update(brands)
            .set({ displayName: data.displayName })
            .where(eq(brands.id, id))
            .returning()
        : await tx
            .insert(brands)
            .values({ displayName: data.displayName })
            .returning();
      if (!brand) throw new NotFoundException();
      await tx.delete(brandAliases).where(eq(brandAliases.brandId, brand.id));
      if (data.aliases.length)
        await tx
          .insert(brandAliases)
          .values(
            [...new Set(data.aliases)].map((alias) => ({
              brandId: brand.id,
              alias,
            })),
          );
      return brand;
    });
  }
  list(query: string) {
    const search = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    const db = this.database.db;
    return db
      .select({
        id: products.id,
        brand: brands.displayName,
        modelNumber: products.modelNumber,
        name: products.displayName,
        category: products.categoryCode,
        archivedAt: products.archivedAt,
      })
      .from(products)
      .innerJoin(brands, eq(products.brandId, brands.id))
      .where(
        query
          ? or(
              ilike(brands.displayName, search),
              ilike(products.modelNumber, search),
              ilike(products.displayName, search),
              exists(
                db
                  .select()
                  .from(brandAliases)
                  .where(
                    and(
                      eq(brandAliases.brandId, brands.id),
                      ilike(brandAliases.alias, search),
                    ),
                  ),
              ),
            )
          : undefined,
      )
      .orderBy(brands.displayName, products.modelNumber);
  }
  archive(id: string) {
    return this.database.db
      .update(products)
      .set({ archivedAt: new Date() })
      .where(eq(products.id, id))
      .returning({ id: products.id })
      .then((rows) => {
        if (!rows.length) throw new NotFoundException();
      });
  }
  async save(data: ProductInput, id?: string) {
    validateProduct(data);
    try {
      return await this.database.db.transaction(async (tx) => {
        await this.tags.validate(tx, data.tagIds, true);
        if (id) {
          const [current] = await tx
            .select()
            .from(products)
            .where(eq(products.id, id))
            .for("update");
          if (!current) throw new NotFoundException();
          if (current.archivedAt)
            throw new ConflictException("Archived products are read-only");
        }
        const product = {
          brandId: data.brandId,
          modelNumber: data.modelNumber,
          displayName: data.displayName ?? null,
          categoryCode: data.categoryCode,
          gloss: data.gloss ?? null,
          colorStatus: data.colorStatus,
          sizeStatus: data.sizeStatus,
          description: data.description,
        };
        const [saved] = id
          ? await tx
              .update(products)
              .set(product)
              .where(eq(products.id, id))
              .returning()
          : await tx.insert(products).values(product).returning();
        const productId = saved.id;
        const existingColors = await tx
          .select()
          .from(colors)
          .where(eq(colors.productId, productId));
        const existingSizes = await tx
          .select()
          .from(sizes)
          .where(eq(sizes.productId, productId));
        const existingVariants = await tx
          .select()
          .from(variants)
          .where(eq(variants.productId, productId));
        const colorRows = data.colors.map((row) => ({
          ...row,
          id: row.id ?? randomUUID(),
        }));
        const sizeRows = data.sizes.map((row) => ({
          ...row,
          id: row.id ?? randomUUID(),
        }));
        const variantRows = data.variants.map((row) => ({
          id: row.id ?? randomUUID(),
          productId,
          colorId: row.color === null ? null : colorRows[row.color].id,
          sizeId: row.size === null ? null : sizeRows[row.size].id,
        }));
        for (const [incoming, existing] of [
          [data.colors, existingColors],
          [data.sizes, existingSizes],
          [data.variants, existingVariants],
        ] as const) {
          if (
            incoming.some(
              (row) =>
                row.id && !existing.some((record) => record.id === row.id),
            )
          )
            throw new BadRequestException(
              "Option ID is not part of this product",
            );
        }
        if (
          variantRows.some((row) =>
            existingVariants.some(
              (old) =>
                old.id === row.id &&
                (old.colorId !== row.colorId || old.sizeId !== row.sizeId),
            ),
          )
        )
          throw new ConflictException(
            "An existing combination cannot be repurposed; remove it and add a new combination",
          );
        await tx.delete(gussets).where(eq(gussets.productId, productId));
        await tx.delete(variants).where(
          and(
            eq(variants.productId, productId),
            variantRows.length
              ? notInArray(
                  variants.id,
                  variantRows.map((row) => row.id),
                )
              : undefined,
          ),
        );
        await tx.delete(colors).where(
          and(
            eq(colors.productId, productId),
            colorRows.length
              ? notInArray(
                  colors.id,
                  colorRows.map((row) => row.id),
                )
              : undefined,
          ),
        );
        await tx.delete(sizes).where(
          and(
            eq(sizes.productId, productId),
            sizeRows.length
              ? notInArray(
                  sizes.id,
                  sizeRows.map((row) => row.id),
                )
              : undefined,
          ),
        );
        for (const row of colorRows) {
          const values = {
            label: row.label,
            brandColorCode: row.brandColorCode ?? null,
            gloss: row.gloss ?? null,
          };
          await tx
            .insert(colors)
            .values({ ...values, productId, id: row.id })
            .onConflictDoUpdate({ target: colors.id, set: values });
        }
        for (const row of sizeRows) {
          await tx
            .insert(sizes)
            .values({ productId, id: row.id, label: row.label })
            .onConflictDoUpdate({
              target: sizes.id,
              set: { label: row.label },
            });
          await tx.delete(fitRanges).where(eq(fitRanges.sizeId, row.id));
          if (row.ranges.length)
            await tx
              .insert(fitRanges)
              .values(
                row.ranges.map((range) => ({ ...range, sizeId: row.id })),
              );
        }
        if (variantRows.length)
          await tx
            .insert(variants)
            .values(variantRows)
            .onConflictDoNothing({ target: variants.id });
        await tx
          .insert(productDesigns)
          .values({ productId, attributes: data.design })
          .onConflictDoUpdate({
            target: productDesigns.productId,
            set: { attributes: data.design },
          });
        await tx
          .delete(productFibers)
          .where(eq(productFibers.productId, productId));
        if (data.fibers.length)
          await tx
            .insert(productFibers)
            .values(
              data.fibers.map((row) => ({
                productId,
                fiberCode: row.code,
                percent: row.percent,
              })),
            );
        if (data.gussets.length)
          await tx
            .insert(gussets)
            .values(
              data.gussets.map((row) => ({
                productId,
                scope: row.scope,
                attributes: row.attributes,
                colorId:
                  row.scope === "color" ? colorRows[row.index!].id : null,
                sizeId: row.scope === "size" ? sizeRows[row.index!].id : null,
                variantId:
                  row.scope === "variant" ? variantRows[row.index!].id : null,
              })),
            );
        await tx
          .delete(productTags)
          .where(eq(productTags.productId, productId));
        if (data.tagIds.length)
          await tx
            .insert(productTags)
            .values(data.tagIds.map((tagId) => ({ productId, tagId })));
        return { id: productId };
      });
    } catch (error) {
      const pg = (error as { cause?: { code?: string } }).cause;
      if (pg?.code === "23505")
        throw new ConflictException(
          "This brand and model or option already exists",
        );
      if (pg?.code === "23503")
        throw new ConflictException(
          "Select existing records; a specification linked to a work cannot be removed",
        );
      throw error;
    }
  }
  private async record(tx: Transaction, id: string) {
    const [row] = await tx
      .select({
        product: products,
        brand: brands.displayName,
        design: productDesigns.attributes,
      })
      .from(products)
      .innerJoin(brands, eq(brands.id, products.brandId))
      .leftJoin(productDesigns, eq(productDesigns.productId, products.id))
      .where(eq(products.id, id));
    if (!row) throw new NotFoundException();
    const colorRows = await tx
      .select()
      .from(colors)
      .where(eq(colors.productId, id))
      .orderBy(colors.label, colors.id);
    const sizeRows = await tx
      .select()
      .from(sizes)
      .where(eq(sizes.productId, id))
      .orderBy(sizes.label);
    const rangeRows = sizeRows.length
      ? await tx
          .select()
          .from(fitRanges)
          .where(
            inArray(
              fitRanges.sizeId,
              sizeRows.map((size) => size.id),
            ),
          )
      : [];
    const variantRows = await tx
      .select()
      .from(variants)
      .where(eq(variants.productId, id))
      .orderBy(variants.colorId, variants.sizeId);
    const fiberRows = await tx
      .select()
      .from(productFibers)
      .where(eq(productFibers.productId, id))
      .orderBy(productFibers.fiberCode);
    const gussetRows = await tx
      .select()
      .from(gussets)
      .where(eq(gussets.productId, id));
    return {
      ...row,
      colorRows,
      sizeRows,
      rangeRows,
      variantRows,
      fiberRows,
      gussetRows,
    };
  }
  async get(id: string) {
    return this.database.db.transaction(
      async (tx) => {
        const {
          product,
          design,
          colorRows,
          sizeRows,
          rangeRows,
          variantRows,
          fiberRows,
          gussetRows,
        } = await this.record(tx, id);
        const {
          brandId,
          modelNumber,
          displayName,
          categoryCode,
          gloss,
          colorStatus,
          sizeStatus,
          description,
          archivedAt,
        } = product;
        return {
          brandId,
          modelNumber,
          displayName,
          categoryCode,
          gloss,
          colorStatus,
          sizeStatus,
          description,
          design: design ?? {},
          archivedAt,
          colors: colorRows.map(({ id, label, gloss, brandColorCode }) => ({
            id,
            label,
            gloss,
            brandColorCode,
          })),
          sizes: sizeRows.map(({ id, label }) => ({
            id,
            label,
            ranges: rangeRows
              .filter((row) => row.sizeId === id)
              .map(
                ({ heightMinCm, heightMaxCm, weightMinKg, weightMaxKg }) => ({
                  heightMinCm,
                  heightMaxCm,
                  weightMinKg,
                  weightMaxKg,
                }),
              ),
          })),
          variants: variantRows.map((row) => ({
            id: row.id,
            color: row.colorId
              ? colorRows.findIndex((color) => color.id === row.colorId)
              : null,
            size: row.sizeId
              ? sizeRows.findIndex((size) => size.id === row.sizeId)
              : null,
          })),
          fibers: fiberRows.map((row) => ({
            code: row.fiberCode,
            percent: row.percent,
          })),
          gussets: gussetRows.map((row) => ({
            scope: row.scope,
            index: row.colorId
              ? colorRows.findIndex((color) => color.id === row.colorId)
              : row.sizeId
                ? sizeRows.findIndex((size) => size.id === row.sizeId)
                : row.variantId
                  ? variantRows.findIndex(
                      (variant) => variant.id === row.variantId,
                    )
                  : null,
            attributes: row.attributes,
          })),
          tagIds: (
            await tx
              .select()
              .from(productTags)
              .where(eq(productTags.productId, id))
          ).map((row) => row.tagId),
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }
  async requireLinkableProduct(
    tx: Transaction,
    productId: string,
    alreadyLinked: boolean,
  ) {
    const [product] = await tx
      .select({ archivedAt: products.archivedAt })
      .from(products)
      .where(eq(products.id, productId))
      .for("update");
    if (!product || (product.archivedAt && !alreadyLinked))
      throw new BadRequestException(
        "Select an active product when adding a new association",
      );
  }

  async requireProductVariant(
    tx: Transaction,
    productId: string,
    variantId: string,
  ) {
    const [variant] = await tx
      .select({ id: variants.id })
      .from(variants)
      .where(and(eq(variants.productId, productId), eq(variants.id, variantId)));
    if (!variant)
      throw new BadRequestException(
        "The selected variant belongs to another product",
      );
  }

  async publicRecord(tx: Transaction, id: string) {
    const {
      product,
      brand,
      design,
      colorRows,
      sizeRows,
      rangeRows,
      variantRows,
      fiberRows,
      gussetRows,
    } = await this.record(tx, id);
    const common =
      gussetRows.find((row) => row.scope === "product")?.attributes ?? {};
    return {
      id,
      brand,
      modelNumber: product.modelNumber,
      name: product.displayName,
      category: product.categoryCode,
      gloss: product.gloss,
      description: product.description,
      design,
      gusset: common,
      fibers: fiberRows.map((row) => ({
        code: row.fiberCode,
        percent: row.percent,
      })),
      variants: variantRows.map((variant) => {
        const color = colorRows.find((row) => row.id === variant.colorId);
        const size = sizeRows.find((row) => row.id === variant.sizeId);
        return {
          id: variant.id,
          color: color?.label ?? null,
          brandColorCode: color?.brandColorCode ?? null,
          size: size?.label ?? null,
          gloss: color?.gloss ?? product.gloss,
          gusset: effectiveGusset(
            common,
            gussetRows.find(
              (row) => row.colorId && row.colorId === variant.colorId,
            )?.attributes ?? {},
            gussetRows.find(
              (row) => row.sizeId && row.sizeId === variant.sizeId,
            )?.attributes ?? {},
            gussetRows.find((row) => row.variantId === variant.id)
              ?.attributes ?? {},
          ),
          ranges: rangeRows
            .filter((row) => row.sizeId === variant.sizeId)
            .map(({ heightMinCm, heightMaxCm, weightMinKg, weightMaxKg }) => ({
              heightMinCm,
              heightMaxCm,
              weightMinKg,
              weightMaxKg,
            })),
        };
      }),
    };
  }
}
