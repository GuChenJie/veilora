import { z } from "zod";
import {
  dimensionStatus,
  glossGrade,
  gussetScope,
} from "../../database/schema";
import { categoryCodes, fiberCodes } from "../catalog";

const label = z.string().trim().min(1).max(200);
const hint = z.string().trim().max(500).optional();
const rank = z.enum(["low", "medium", "high"]).optional();
const state = z.enum(["yes", "no", "unknown", "not_applicable"]).optional();
const number = z.number().finite();
const id = z.uuid();
const gloss = z.enum(glossGrade.enumValues).nullish();
const range = z
  .strictObject({
    heightMinCm: number.positive().max(300).nullish(),
    heightMaxCm: number.positive().max(300).nullish(),
    weightMinKg: number.positive().max(500).nullish(),
    weightMaxKg: number.positive().max(500).nullish(),
  })
  .refine((row) => {
    const { heightMinCm, heightMaxCm, weightMinKg, weightMaxKg } = row;
    return (
      Object.values(row).some((value) => value != null) &&
      (heightMinCm == null ||
        heightMaxCm == null ||
        heightMinCm <= heightMaxCm) &&
      (weightMinKg == null || weightMaxKg == null || weightMinKg <= weightMaxKg)
    );
  }, "Invalid fit range");

export const brandDto = z.strictObject({
  displayName: label,
  aliases: z.array(label).max(40).default([]),
});
export const productDto = z.strictObject({
  brandId: id,
  modelNumber: label,
  displayName: label.nullish(),
  categoryCode: z.enum(categoryCodes),
  gloss,
  colorStatus: z.enum(dimensionStatus.enumValues),
  sizeStatus: z.enum(dimensionStatus.enumValues),
  description: z
    .strictObject({
      sheerness: z.enum(["sheer", "semi_sheer", "opaque"]).optional(),
      denier: number.positive().optional(),
      thicknessLabel: hint,
      fleece: state,
      fleeceGrade: z.enum(["light", "medium", "heavy"]).optional(),
      silkiness: rank,
      softness: rank,
      gender: z.enum(["male", "female", "unisex"]).optional(),
      patterns: z
        .array(
          z.enum([
            "none",
            "polka_dot",
            "stripe",
            "check",
            "floral",
            "geometric",
            "animal",
            "other",
          ]),
        )
        .max(8)
        .optional(),
      fabricStructure: hint,
      seasons: z
        .array(z.enum(["spring", "summer", "autumn", "winter"]))
        .max(4)
        .optional(),
      temperatureMinC: number.min(-100).max(100).optional(),
      temperatureMaxC: number.min(-100).max(100).optional(),
      temperatureConditions: hint,
    })
    .default({}),
  design: z
    .strictObject({
      fixationMethod: hint,
      waistband: hint,
      neckline: hint,
      sleeveLength: hint,
      hem: hint,
      lowerBodyCoverage: hint,
      legLength: hint,
      skirtLength: hint,
      skirtShape: hint,
      bodiceConnection: hint,
      skirtLining: state,
      footEnd: z
        .enum(["covered", "open_toe", "stirrup", "footless"])
        .optional(),
      toePost: state,
      footShape: z.enum(["shaped", "unshaped", "unknown"]).optional(),
      toeReinforcement: state,
      pantySectionThickening: state,
      gussetThickening: state,
      gussetLining: state,
      extraFeatures: z
        .array(z.enum(["added_skirt", "integrated_legs"]))
        .max(2)
        .optional(),
    })
    .default({}),
  colors: z
    .array(
      z.strictObject({
        id: id.optional(),
        label,
        brandColorCode: label.nullish(),
        gloss,
      }),
    )
    .max(60),
  sizes: z
    .array(
      z.strictObject({
        id: id.optional(),
        label,
        ranges: z.array(range).max(30).default([]),
      }),
    )
    .max(60),
  variants: z
    .array(
      z.strictObject({
        id: id.optional(),
        color: z.number().int().nonnegative().nullable(),
        size: z.number().int().nonnegative().nullable(),
      }),
    )
    .max(300),
  fibers: z
    .array(
      z.strictObject({
        code: z.enum(fiberCodes),
        percent: number.positive().max(100).nullish(),
      }),
    )
    .max(10),
  gussets: z
    .array(
      z.strictObject({
        scope: z.enum(gussetScope.enumValues),
        index: z.number().int().nonnegative().nullable(),
        attributes: z.strictObject({
          presence: state,
          bottomCoverage: z
            .enum(["covered", "open", "openable", "unknown"])
            .optional(),
          frontOpening: state,
          frontDirection: z
            .enum(["vertical", "horizontal", "diagonal", "unknown"])
            .optional(),
          pouch: state,
          pouchShape: hint,
          bottomFastener: z
            .enum(["none", "snap", "button", "other", "unknown"])
            .optional(),
          frontFastener: z
            .enum(["none", "snap", "button", "other", "unknown"])
            .optional(),
          singleLine: state,
          t: state,
          seamless: state,
          rear: state,
          butterfly: state,
        }),
      }),
    )
    .max(300),
  tagIds: z.array(id).max(6),
});
export type ProductInput = z.infer<typeof productDto>;
