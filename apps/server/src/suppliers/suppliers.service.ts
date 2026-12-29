import { Injectable, NotFoundException } from "@nestjs/common";
import { Database } from "../database/database.module";
import {
  brands,
  productSuppliers,
  products,
  suppliers,
} from "../database/entities";
import type { SupplierInput } from "./dto/supplier.dto";

@Injectable()
export class SuppliersService {
  constructor(private readonly database: Database) {}

  async list(query: string) {
    const search = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    const qb = this.database.manager
      .getRepository(suppliers)
      .createQueryBuilder("supplier")
      .select("supplier.id", "id")
      .addSelect("supplier.name", "name")
      .addSelect("supplier.kind", "kind")
      .addSelect("supplier.dropshipScope", "dropshipScope")
      .addSelect("supplier.platform", "platform")
      .addSelect("supplier.province", "province")
      .addSelect("supplier.city", "city")
      .addSelect("supplier.archivedAt", "archivedAt")
      .addSelect("COUNT(DISTINCT ps.product_id)::int", "productCount")
      .leftJoin("product_supplier", "ps", "ps.supplier_id = supplier.id")
      .groupBy("supplier.id")
      .orderBy("supplier.name", "ASC");
    if (query)
      qb.where(
        "supplier.name ILIKE :search OR supplier.address ILIKE :search",
        { search },
      );
    return qb.getRawMany();
  }

  async productOptions() {
    return this.database.manager
      .getRepository(products)
      .createQueryBuilder("product")
      .select("product.id", "id")
      .addSelect("product.modelNumber", "modelNumber")
      .addSelect("product.displayName", "displayName")
      .addSelect("brand.displayName", "brand")
      .innerJoin(brands.options.name, "brand", "brand.id = product.brandId")
      .where("product.archivedAt IS NULL")
      .orderBy("brand.displayName", "ASC")
      .addOrderBy("product.modelNumber", "ASC")
      .getRawMany();
  }

  async get(id: string) {
    return this.database.read(async (tx) => {
      const supplier = await tx.getRepository(suppliers).findOneBy({ id });
      if (!supplier) throw new NotFoundException();
      const productRows = await tx
        .getRepository(productSuppliers)
        .findBy({ supplierId: id });
      return {
        ...supplier,
        products: productRows.map((row) => ({
          productId: row.productId,
          supplierSku: row.supplierSku,
          sourceUrl: row.sourceUrl,
          minOrderQuantity: row.minOrderQuantity,
          quotePrice: row.quotePrice,
          currency: row.currency,
          leadTimeDays: row.leadTimeDays,
          isPrimary: row.isPrimary,
          notes: row.notes,
        })),
      };
    });
  }

  async save(data: SupplierInput, id?: string) {
    return this.database.manager.transaction(async (tx) => {
      const repository = tx.getRepository(suppliers);
      const { products: productInputs, ...supplierData } = data;
      let supplierId = id;
      if (id) {
        const result = await repository.update({ id }, supplierData);
        if (result.affected !== 1) throw new NotFoundException();
      } else {
        supplierId = (await repository.insert(supplierData)).identifiers[0]
          .id as string;
      }
      await tx
        .getRepository(productSuppliers)
        .delete({ supplierId: supplierId! });
      for (const row of productInputs) {
        if (row.isPrimary)
          await tx
            .getRepository(productSuppliers)
            .createQueryBuilder()
            .update()
            .set({ isPrimary: false })
            .where("product_id = :productId", { productId: row.productId })
            .execute();
      }
      if (productInputs.length)
        await tx
          .getRepository(productSuppliers)
          .insert(
            productInputs.map((row) => ({ ...row, supplierId: supplierId! })),
          );
      return { id: supplierId };
    });
  }

  async archive(id: string) {
    const result = await this.database.manager
      .getRepository(suppliers)
      .update({ id }, { archivedAt: new Date() });
    if (result.affected !== 1) throw new NotFoundException();
  }
}
