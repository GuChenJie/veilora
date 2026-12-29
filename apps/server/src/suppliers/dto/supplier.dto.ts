import { z } from "zod";
import { legalEntityTypes, supplierKinds } from "../../database/entities";

const text = z.string().trim().max(500).nullish();
const label = z.string().trim().min(1).max(200);
const id = z.uuid();
const nonnegativeInt = z.number().int().nonnegative().nullish();

export const supplierDto = z
  .strictObject({
    name: label,
    kind: z.enum(supplierKinds),
    legalEntityType: z.enum(legalEntityTypes).nullish(),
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
