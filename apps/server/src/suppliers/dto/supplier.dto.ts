import { z } from "zod";
import { dropshipScopes, supplierKinds } from "../../database/entities";

const text = z.string().trim().max(500).nullish();
const label = z.string().trim().min(1).max(200);
const id = z.uuid();
const percent = z.number().finite().min(0).max(100).nullish();
const nonnegativeInt = z.number().int().nonnegative().nullish();

export const supplierDto = z
  .strictObject({
    name: label,
    kind: z.enum(supplierKinds),
    dropshipScope: z.enum(dropshipScopes).default("none"),
    dropshipDomesticAddress: z.string().trim().max(1000).nullish(),
    dropshipInternationalAddress: z.string().trim().max(1000).nullish(),
    platform: z.string().trim().min(1).max(40).default("1688"),
    platformShopUrl: text,
    platformYears: nonnegativeInt,
    supplierRating: text,
    platformBadge: text,
    mainBusiness: text,
    legalName: text,
    foundedOn: z.iso.date().nullish(),
    legalRepresentative: text,
    enterpriseStatus: text,
    areaSqm: z.number().finite().positive().nullish(),
    employeeCount: nonnegativeInt,
    productionEmployeeCount: nonnegativeInt,
    equipmentCount: nonnegativeInt,
    equipmentSummary: text,
    coreMaterials: text,
    warehouseProvince: text,
    onlinePlatformCount: nonnegativeInt,
    oemPercent: percent,
    odmPercent: percent,
    rdEngineerCount: nonnegativeInt,
    annualNewStyleCount: nonnegativeInt,
    sampleLeadDays: nonnegativeInt,
    qualityInspectionType: text,
    province: text,
    city: text,
    district: text,
    address: text,
    contactName: text,
    contactPhone: text,
    contactWechat: text,
    notes: z.string().trim().max(4000).nullish(),
    products: z
      .array(
        z.strictObject({
          productId: id,
          supplierSku: text,
          sourceUrl: text,
          minOrderQuantity: nonnegativeInt,
          quotePrice: z.number().finite().nonnegative().nullish(),
          currency: z.string().trim().min(3).max(8).nullish(),
          leadTimeDays: nonnegativeInt,
          isPrimary: z.boolean().default(false),
          notes: z.string().trim().max(2000).nullish(),
        }),
      )
      .max(500)
      .default([]),
  })
  .superRefine((value, context) => {
    const productIds = new Set<string>();
    for (const [index, row] of value.products.entries()) {
      if (productIds.has(row.productId))
        context.addIssue({
          code: "custom",
          message: "A product can only be linked once per supplier",
          path: ["products", index, "productId"],
        });
      productIds.add(row.productId);
    }
  });

export type SupplierInput = z.infer<typeof supplierDto>;
