import { z } from "zod";
import {
  derivativeKind,
  productPurpose,
  rightsStatus,
  sourceKind,
} from "../../database/entities";

export const id = z.uuid();
const uniqueIds = z
  .array(id)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length, "Duplicate ID");
export const textDto = z.strictObject({
  title: z.string().trim().max(250),
  body: z.string().trim().max(30_000).nullable(),
  alt: z
    .array(z.strictObject({ imageId: id, text: z.string().trim().max(500) }))
    .max(100),
});
export const setDto = z.strictObject({
  imageIds: uniqueIds,
  coverImageId: id.nullable(),
});
export const imageDto = z.strictObject({
  source: z.enum(sourceKind),
  rights: z.enum(rightsStatus),
  sourceReference: z.string().trim().max(1000).nullable(),
});
export const reviewDto = z.strictObject({
  target: z.enum(["work", "text", "images"]),
  result: z.enum(["approved", "rejected"]),
});
export const publishDto = reviewDto.pick({ target: true });
export const imageReviewDto = z.strictObject({
  result: z.enum(["approved", "rejected"]),
});
export const linkDto = z.strictObject({
  tagIds: uniqueIds,
  products: z
    .array(
      z.strictObject({
        productId: id,
        purpose: z.enum(productPurpose),
        images: z
          .array(z.strictObject({ imageId: id, variantId: id.nullable() }))
          .max(100),
      }),
    )
    .max(100),
});
export const kindDto = z.enum(derivativeKind);
export const eventDto = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("view") }),
  z.strictObject({ type: z.literal("recommendation"), targetId: id }),
]);
