import assert from "node:assert/strict";
import test from "node:test";
import { NotFoundException } from "@nestjs/common";
import { supplierDto } from "./dto/supplier.dto";
import { SuppliersService } from "./suppliers.service";
import { productSuppliers, suppliers } from "../database/entities";
import type { Database } from "../database/database.module";

const supplierId = "11111111-1111-4111-8111-111111111111";
const productId = "22222222-2222-4222-8222-222222222222";

function baseInput() {
  return supplierDto.parse({
    name: "供应商甲",
    kind: "factory",
    legalEntityType: "limited_company",
    products: [
      {
        productId,
        supplierSku: "SKU-01",
        sourceUrl: "https://example.test/item",
        minOrderQuantity: 10,
        quotePrice: 8.5,
        currency: "CNY",
        leadTimeDays: 5,
        isPrimary: true,
        notes: null,
      },
    ],
  });
}

function serviceWith(database: object) {
  return new SuppliersService(database as Database);
}

test("supplier DTO accepts upstream and legal entity enums, and rejects invalid values", () => {
  const parsed = baseInput();
  assert.equal(parsed.kind, "factory");
  assert.equal(parsed.legalEntityType, "limited_company");
  assert.equal(
    supplierDto.safeParse({ ...parsed, kind: "factory_group" }).success,
    false,
  );
  assert.equal(
    supplierDto.safeParse({ ...parsed, legalEntityType: "factory" }).success,
    false,
  );
  assert.equal(
    supplierDto.safeParse({
      ...parsed,
      products: [parsed.products[0], parsed.products[0]],
    }).success,
    false,
  );
});

test("supplier DTO rejects removed dropship fields", () => {
  for (const [key, value] of Object.entries({
    dropshipScope: "domestic",
    dropshipDomesticAddress: "浙江省义乌市",
    dropshipInternationalAddress: "Los Angeles, CA",
  })) {
    assert.equal(
      supplierDto.safeParse({ ...baseInput(), [key]: value }).success,
      false,
      `Unexpectedly accepted ${key}`,
    );
  }
});

test("supplier DTO rejects removed platform and main business fields", () => {
  for (const [key, value] of Object.entries({
    platform: "1688",
    platformShopUrl: "https://example.test/shop",
    platformYears: 3,
    supplierRating: "五星供应商",
    platformBadge: "超级工厂",
    mainBusiness: "丝袜批发",
  })) {
    assert.equal(
      supplierDto.safeParse({ ...baseInput(), [key]: value }).success,
      false,
      `Unexpectedly accepted ${key}`,
    );
  }
});

test("list returns rows and applies an escaped name search", async () => {
  const calls: unknown[] = [];
  const result = [{ id: supplierId, name: "供应商甲", productCount: 1 }];
  const qb = {
    select(...args: unknown[]) {
      calls.push(["select", ...args]);
      return this;
    },
    addSelect(...args: unknown[]) {
      calls.push(["addSelect", ...args]);
      return this;
    },
    leftJoin(...args: unknown[]) {
      calls.push(["leftJoin", ...args]);
      return this;
    },
    groupBy(...args: unknown[]) {
      calls.push(["groupBy", ...args]);
      return this;
    },
    orderBy(...args: unknown[]) {
      calls.push(["orderBy", ...args]);
      return this;
    },
    where(...args: unknown[]) {
      calls.push(["where", ...args]);
      return this;
    },
    getRawMany: async () => result,
  };
  const database = {
    manager: {
      getRepository: () => ({ createQueryBuilder: () => qb }),
    },
  };
  const rows = await serviceWith(database).list("袜%_");
  assert.equal(rows, result);
  assert.deepEqual(calls.at(-1), [
    "where",
    "supplier.name ILIKE :search",
    { search: "%袜\\%\\_%" },
  ]);
});

test("get maps supplier product links and returns not found for an unknown ID", async () => {
  const link = {
    productId,
    supplierId,
    supplierSku: "SKU-01",
    sourceUrl: null,
    minOrderQuantity: 10,
    quotePrice: 8.5,
    currency: "CNY",
    leadTimeDays: 5,
    isPrimary: true,
    notes: null,
  };
  const database = {
    read: async (callback: (tx: object) => Promise<unknown>) =>
      callback({
        getRepository: (entity: unknown) =>
          entity === suppliers
            ? { findOneBy: async () => ({ id: supplierId, name: "供应商甲" }) }
            : { findBy: async () => [link] },
      }),
  };
  const result = await serviceWith(database).get(supplierId);
  assert.deepEqual(result, {
    id: supplierId,
    name: "供应商甲",
    products: [
      {
        productId,
        supplierSku: "SKU-01",
        sourceUrl: null,
        minOrderQuantity: 10,
        quotePrice: 8.5,
        currency: "CNY",
        leadTimeDays: 5,
        isPrimary: true,
        notes: null,
      },
    ],
  });

  const missing = serviceWith({
    read: async (callback: (tx: object) => Promise<unknown>) =>
      callback({ getRepository: () => ({ findOneBy: async () => null }) }),
  });
  await assert.rejects(missing.get(supplierId), NotFoundException);
});

test("save creates supplier and product link in one transaction", async () => {
  const calls: unknown[] = [];
  const supplierRepository = {
    insert: async (data: unknown) => {
      calls.push(["supplier.insert", data]);
      return { identifiers: [{ id: supplierId }] };
    },
  };
  const linkRepository = {
    delete: async (criteria: unknown) => calls.push(["links.delete", criteria]),
    insert: async (data: unknown) => calls.push(["links.insert", data]),
    createQueryBuilder: () => ({
      update() {
        return this;
      },
      set(data: unknown) {
        calls.push(["links.clear-primary", data]);
        return this;
      },
      where(...args: unknown[]) {
        calls.push(["links.where", ...args]);
        return this;
      },
      execute: async () => undefined,
    }),
  };
  let transactionCount = 0;
  const database = {
    manager: {
      transaction: async (callback: (tx: object) => Promise<unknown>) => {
        transactionCount += 1;
        return callback({
          getRepository: (entity: unknown) =>
            entity === suppliers ? supplierRepository : linkRepository,
        });
      },
    },
  };
  const result = await serviceWith(database).save(baseInput());
  assert.deepEqual(result, { id: supplierId });
  assert.equal(transactionCount, 1);
  assert.equal(calls[0] instanceof Array && calls[0][0], "supplier.insert");
  assert.deepEqual(calls.at(-1), [
    "links.insert",
    [
      {
        productId,
        supplierSku: "SKU-01",
        sourceUrl: "https://example.test/item",
        minOrderQuantity: 10,
        quotePrice: 8.5,
        currency: "CNY",
        leadTimeDays: 5,
        isPrimary: true,
        notes: null,
        supplierId,
      },
    ],
  ]);
});

test("save updates a supplier and rejects an unknown supplier ID", async () => {
  let updateCount = 0;
  const database = {
    manager: {
      transaction: async (callback: (tx: object) => Promise<unknown>) =>
        callback({
          getRepository: (entity: unknown) =>
            entity === suppliers
              ? {
                  update: async () => {
                    updateCount += 1;
                    return { affected: 0 };
                  },
                }
              : { delete: async () => undefined },
        }),
    },
  };
  await assert.rejects(
    serviceWith(database).save(baseInput(), supplierId),
    NotFoundException,
  );
  assert.equal(updateCount, 1);
});

test("archive soft-deletes supplier and reports unknown IDs", async () => {
  let criteria: unknown;
  let values: unknown;
  const database = {
    manager: {
      getRepository: () => ({
        update: async (where: unknown, data: unknown) => {
          criteria = where;
          values = data;
          return { affected: 1 };
        },
      }),
    },
  };
  await serviceWith(database).archive(supplierId);
  assert.deepEqual(criteria, { id: supplierId });
  assert.ok((values as { archivedAt: Date }).archivedAt instanceof Date);

  const missing = serviceWith({
    manager: {
      getRepository: () => ({ update: async () => ({ affected: 0 }) }),
    },
  });
  await assert.rejects(missing.archive(supplierId), NotFoundException);
});

test("product options returns active catalog rows", async () => {
  const result = [{ id: productId, brand: "品牌甲", modelNumber: "A-01" }];
  const calls: unknown[] = [];
  const qb = {
    select(...args: unknown[]) {
      calls.push(["select", ...args]);
      return this;
    },
    addSelect(...args: unknown[]) {
      calls.push(["addSelect", ...args]);
      return this;
    },
    innerJoin(...args: unknown[]) {
      calls.push(["innerJoin", ...args]);
      return this;
    },
    leftJoin(...args: unknown[]) {
      calls.push(["leftJoin", ...args]);
      return this;
    },
    where(...args: unknown[]) {
      calls.push(["where", ...args]);
      return this;
    },
    orderBy(...args: unknown[]) {
      calls.push(["orderBy", ...args]);
      return this;
    },
    addOrderBy(...args: unknown[]) {
      calls.push(["addOrderBy", ...args]);
      return this;
    },
    getRawMany: async () => result,
  };
  const database = {
    manager: { getRepository: () => ({ createQueryBuilder: () => qb }) },
  };
  assert.equal(await serviceWith(database).productOptions(), result);
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === "where"));
  assert.ok(productSuppliers.options.name);
});
