import { BadRequestException } from "@nestjs/common";
import type { ProductInput } from "./dto/product.dto";

function insist(valid: boolean, message: string): asserts valid {
  if (!valid) throw new BadRequestException(message);
}
function distinct<T>(list: T[]) {
  return new Set(list).size === list.length;
}
export function validateProduct(data: ProductInput) {
  const { description: d, design, variants, colors, sizes, gussets } = data;
  insist(
    distinct(sizes.map((size) => size.label)),
    "Size labels must be distinct",
  );
  insist(
    distinct(
      colors.map((color) =>
        color.brandColorCode
          ? `code:${color.brandColorCode}`
          : `name:${color.label}`,
      ),
    ),
    "Colors must be distinct",
  );
  for (const list of [colors, sizes, variants])
    insist(
      distinct(list.flatMap((row) => (row.id ? [row.id] : []))),
      "Duplicate row ID",
    );
  insist(distinct(data.fibers.map((item) => item.code)), "Duplicate fiber");
  insist(
    data.fibers.reduce((sum, item) => sum + (item.percent ?? 0), 0) <=
      100.000001,
    "Fiber percentages exceed 100%",
  );
  insist(
    !d.patterns?.includes("none") || d.patterns.length === 1,
    "No pattern cannot be combined with a pattern",
  );
  insist(
    !d.fleeceGrade || d.fleece === "yes",
    "Fleece grade requires confirmed fleece",
  );
  insist(
    d.temperatureMinC === undefined ||
      d.temperatureMaxC === undefined ||
      d.temperatureMinC <= d.temperatureMaxC,
    "Invalid temperature range",
  );
  insist(
    !design.footShape || design.footEnd === "covered",
    "Foot shape is available only on covered feet",
  );
  insist(
    !design.toeReinforcement ||
      design.toeReinforcement === "not_applicable" ||
      design.footEnd === "covered",
    "Toe reinforcement is available only on covered feet",
  );
  const skirt =
    data.categoryCode === "hosiery_skirt" ||
    data.categoryCode === "hosiery_dress";
  const bodice = ["hosiery_top", "hosiery_bodysuit", "hosiery_dress"].includes(
    data.categoryCode,
  );
  const pantyhose = data.categoryCode === "pantyhose";
  const independent = [
    "ankle",
    "knee_high",
    "over_knee",
    "thigh_high",
  ].includes(data.categoryCode);
  const withLegs =
    independent ||
    pantyhose ||
    data.categoryCode === "hosiery_bodysuit" ||
    !!design.extraFeatures?.includes("integrated_legs");
  insist(
    !design.footEnd || withLegs,
    "Foot-end structure does not apply to this garment",
  );
  insist(
    !design.toePost || design.toePost === "not_applicable" || withLegs,
    "Toe post does not apply to this garment",
  );
  insist(
    !design.pantySectionThickening ||
      design.pantySectionThickening === "not_applicable" ||
      pantyhose,
    "Panty-section thickening applies to tights",
  );
  insist(
    !design.gussetThickening ||
      ["not_applicable", "unknown"].includes(design.gussetThickening) ||
      (withLegs && !independent),
    "Gusset thickening requires a leg body to compare",
  );
  insist(
    !design.extraFeatures?.includes("added_skirt") ||
      pantyhose ||
      data.categoryCode === "hosiery_bodysuit",
    "Added skirt does not apply to this garment",
  );
  insist(
    !(design.neckline || design.sleeveLength || design.hem) || bodice,
    "Upper-body attributes require a bodice",
  );
  insist(
    !(
      design.skirtLength ||
      design.skirtShape ||
      design.bodiceConnection ||
      design.skirtLining
    ) ||
      skirt ||
      !!design.extraFeatures?.includes("added_skirt"),
    "Skirt attributes require a skirt",
  );
  insist(
    (data.colorStatus === "available") === colors.length > 0 &&
      (data.sizeStatus === "available") === sizes.length > 0,
    "Dimension state must agree with recorded colors and sizes",
  );
  insist(
    distinct(variants.map((row) => `${row.color}:${row.size}`)),
    "Duplicate actual combination",
  );
  for (const item of variants) {
    insist(
      (item.color === null
        ? data.colorStatus === "absent"
        : colors[item.color] !== undefined) &&
        (item.size === null
          ? data.sizeStatus === "absent"
          : sizes[item.size] !== undefined),
      "A variant must select known product options",
    );
  }
  insist(
    distinct(gussets.map((row) => `${row.scope}:${row.index}`)),
    "Duplicate gusset scope",
  );
  for (const row of gussets) {
    insist(
      !independent ||
        (row.scope === "product" &&
          Object.keys(row.attributes).length === 1 &&
          row.attributes.presence === "not_applicable"),
      "Gusset structure does not apply to independent hosiery",
    );
    insist(
      row.scope === "product"
        ? row.index === null
        : row.index !== null &&
            !!{ color: colors, size: sizes, variant: variants }[row.scope][
              row.index
            ],
      "Gusset override must target one actual product option",
    );
    const a = row.attributes;
    insist(
      !a.frontDirection || !a.frontOpening || a.frontOpening === "yes",
      "A front opening direction requires a front opening",
    );
  }
}

export function effectiveGusset(
  base: Record<string, unknown>,
  color: Record<string, unknown>,
  size: Record<string, unknown>,
  combination: Record<string, unknown>,
) {
  const result = { ...base, ...color, ...size, ...combination };
  for (const key of Object.keys(color))
    if (key in size && color[key] !== size[key] && !(key in combination))
      result[key] = "unknown";
  return result;
}
