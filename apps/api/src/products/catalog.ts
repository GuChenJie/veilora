export const categoryCodes = [
  "pantyhose",
  "ankle",
  "knee_high",
  "over_knee",
  "thigh_high",
  "hosiery_top",
  "hosiery_bodysuit",
  "hosiery_skirt",
  "hosiery_dress",
] as const;
export const categoryRows = [
  ["independent_hosiery", null],
  ["skirtwear", null],
  ...categoryCodes.map(
    (code) =>
      [
        code,
        ["ankle", "knee_high", "over_knee", "thigh_high"].includes(code)
          ? "independent_hosiery"
          : ["hosiery_skirt", "hosiery_dress"].includes(code)
            ? "skirtwear"
            : null,
      ] as const,
  ),
] as const;
export const fiberCodes = [
  "nylon",
  "elastane",
  "polyester",
  "cotton",
  "wool",
  "cashmere",
  "acrylic",
  "viscose",
  "modal",
  "silk",
] as const;
