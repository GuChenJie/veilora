import { In, Not, QueryFailedError } from "typeorm";
import type { DatabaseError } from "pg";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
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
} from "../database/entities";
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
    const rows = await this.database.manager
      .getRepository(brands)
      .find({ order: { displayName: "ASC" } });
    const aliases = await this.database.manager
      .getRepository(brandAliases)
      .find({ order: { alias: "ASC" } });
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
    return this.database.manager.transaction(async (tx) => {
      const repository = tx.getRepository(brands);
      const displayName = data.displayName;
      if (id) {
        const result = await repository.update({ id }, { displayName });
        if (result.affected !== 1) throw new NotFoundException();
      }
      const brandId =
        id ??
        ((await repository.insert({ displayName })).identifiers[0]
          .id as string);
      await tx.getRepository(brandAliases).delete({ brandId });
      if (data.aliases.length)
        await tx.getRepository(brandAliases).insert(
          [...new Set(data.aliases)].map((alias) => ({
            brandId,
            alias,
          })),
        );
      return { id: brandId, displayName };
    });
  }
  list(query: string) {
    const search = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    const db = this.database.manager;
    const productsQuery = db
      .getRepository(products)
      .createQueryBuilder("products")
      .select("products.id", "id")
      .addSelect("brands.displayName", "brand")
      .addSelect("products.modelNumber", "modelNumber")
      .addSelect("products.displayName", "name")
      .addSelect("products.categoryCode", "category")
      .addSelect("products.archivedAt", "archivedAt")
      .innerJoin(brands.options.name, "brands", "products.brandId = brands.id")
      .orderBy("brands.displayName", "ASC")
      .addOrderBy("products.modelNumber", "ASC");
    if (query) {
      const aliases = db
        .getRepository(brandAliases)
        .createQueryBuilder("brandAliases")
        .select("1")
        .where(
          "brandAliases.brandId = brands.id AND brandAliases.alias ILIKE :search",
        );
      productsQuery.where(
        `brands.displayName ILIKE :search OR products.modelNumber ILIKE :search
        OR products.displayName ILIKE :search OR EXISTS (${aliases.getQuery()})`,
        { search },
      );
    }
    return productsQuery.getRawMany<{
      id: string;
      brand: string;
      modelNumber: string;
      name: string | null;
      category: string;
      archivedAt: Date | null;
    }>();
  }
  archive(id: string) {
    return this.database.manager
      .getRepository(products)
      .update({ id }, { archivedAt: new Date() })
      .then(({ affected }) => {
        if (affected !== 1) throw new NotFoundException();
      });
  }
  async save(data: ProductInput, id?: string) {
    validateProduct(data);
    try {
      return await this.database.manager.transaction(async (tx) => {
        await this.tags.validate(tx, data.tagIds, true);
        if (id) {
          const [current] = await tx
            .getRepository(products)
            .createQueryBuilder("products")
            .where("products.id = :id")
            .setParameters({ id })
            .setLock("pessimistic_write")
            .getMany();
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
        const repository = tx.getRepository(products);
        if (id) await repository.update({ id }, product);
        const productId =
          id ??
          ((await repository.insert(product)).identifiers[0].id as string);
        const existingColors = await tx
          .getRepository(colors)
          .findBy({ productId: productId });
        const existingSizes = await tx
          .getRepository(sizes)
          .findBy({ productId: productId });
        const existingVariants = await tx
          .getRepository(variants)
          .findBy({ productId: productId });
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
        await tx.getRepository(gussets).delete({ productId: productId });
        await tx.getRepository(variants).delete({
          productId: productId,
          ...(variantRows.length
            ? { id: Not(In(variantRows.map((row) => row.id))) }
            : {}),
        });
        await tx.getRepository(colors).delete({
          productId: productId,
          ...(colorRows.length
            ? { id: Not(In(colorRows.map((row) => row.id))) }
            : {}),
        });
        await tx.getRepository(sizes).delete({
          productId: productId,
          ...(sizeRows.length
            ? { id: Not(In(sizeRows.map((row) => row.id))) }
            : {}),
        });
        for (const row of colorRows) {
          const values = {
            label: row.label,
            brandColorCode: row.brandColorCode ?? null,
            gloss: row.gloss ?? null,
          };
          await tx
            .getRepository(colors)
            .createQueryBuilder()
            .insert()
            .values({ ...values, productId, id: row.id })
            .orUpdate(["label", "brand_color_code", "gloss"], ["id"])
            .execute();
        }
        for (const row of sizeRows) {
          await tx
            .getRepository(sizes)
            .createQueryBuilder()
            .insert()
            .values({ productId, id: row.id, label: row.label })
            .orUpdate(["label"], ["id"])
            .execute();
          await tx.getRepository(fitRanges).delete({ sizeId: row.id });
          if (row.ranges.length)
            await tx
              .getRepository(fitRanges)
              .insert(
                row.ranges.map((range) => ({ ...range, sizeId: row.id })),
              );
        }
        const newVariants = variantRows.filter(
          (row) => !existingVariants.some((old) => old.id === row.id),
        );
        if (newVariants.length)
          await tx.getRepository(variants).insert(newVariants);
        await tx
          .getRepository(productDesigns)
          .createQueryBuilder()
          .insert()
          .values({ productId, attributes: data.design })
          .orUpdate(["attributes"], ["product_id"])
          .execute();
        await tx.getRepository(productFibers).delete({ productId: productId });
        if (data.fibers.length)
          await tx.getRepository(productFibers).insert(
            data.fibers.map((row) => ({
              productId,
              fiberCode: row.code,
              percent: row.percent,
            })),
          );
        if (data.gussets.length)
          await tx.getRepository(gussets).insert(
            data.gussets.map((row) => ({
              productId,
              scope: row.scope,
              attributes: row.attributes,
              colorId: row.scope === "color" ? colorRows[row.index!].id : null,
              sizeId: row.scope === "size" ? sizeRows[row.index!].id : null,
              variantId:
                row.scope === "variant" ? variantRows[row.index!].id : null,
            })),
          );
        await tx.getRepository(productTags).delete({ productId: productId });
        if (data.tagIds.length)
          await tx
            .getRepository(productTags)
            .insert(data.tagIds.map((tagId) => ({ productId, tagId })));
        return { id: productId };
      });
    } catch (error) {
      const pg =
        error instanceof QueryFailedError
          ? (error.driverError as DatabaseError)
          : undefined;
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
    const {
      entities: [product],
      raw: [row],
    } = await tx
      .getRepository(products)
      .createQueryBuilder("products")
      .addSelect("brands.displayName", "brand")
      .addSelect("productDesigns.attributes", "design")
      .innerJoin(brands.options.name, "brands", "brands.id = products.brandId")
      .leftJoin(
        productDesigns.options.name,
        "productDesigns",
        "productDesigns.productId = products.id",
      )
      .where("products.id = :id", { id })
      .getRawAndEntities<{
        brand: string;
        design: Record<string, unknown> | null;
      }>();
    if (!product) throw new NotFoundException();
    const colorRows = await tx
      .getRepository(colors)
      .find({ where: { productId: id }, order: { label: "ASC", id: "ASC" } });
    const sizeRows = await tx
      .getRepository(sizes)
      .find({ where: { productId: id }, order: { label: "ASC" } });
    const rangeRows = sizeRows.length
      ? await tx
          .getRepository(fitRanges)
          .findBy({ sizeId: In(sizeRows.map((size) => size.id)) })
      : [];
    const variantRows = await tx.getRepository(variants).find({
      where: { productId: id },
      order: { colorId: "ASC", sizeId: "ASC" },
    });
    const fiberRows = await tx
      .getRepository(productFibers)
      .find({ where: { productId: id }, order: { fiberCode: "ASC" } });
    const gussetRows = await tx
      .getRepository(gussets)
      .findBy({ productId: id });
    return {
      product,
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
    return this.database.read(async (tx) => {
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
            .map(({ heightMinCm, heightMaxCm, weightMinKg, weightMaxKg }) => ({
              heightMinCm,
              heightMaxCm,
              weightMinKg,
              weightMaxKg,
            })),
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
          await tx.getRepository(productTags).findBy({ productId: id })
        ).map((row) => row.tagId),
      };
    });
  }
  async requireLinkableProduct(
    tx: Transaction,
    productId: string,
    alreadyLinked: boolean,
  ) {
    const [product] = await tx
      .getRepository(products)
      .createQueryBuilder("products")
      .select("products.archivedAt", "archivedAt")
      .where("products.id = :productId")
      .setParameters({ productId })
      .setLock("pessimistic_write")
      .getRawMany<{ archivedAt: Date | null }>();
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
      .getRepository(variants)
      .find({ where: { productId: productId, id: variantId }, select: ["id"] });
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
