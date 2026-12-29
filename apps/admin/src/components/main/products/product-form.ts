export type OptionMap = Record<string, string>;
export type Field = [
  key: string,
  label: string,
  options?: OptionMap | "number" | "multi",
];
export const categoryNames: OptionMap = {
  independent_hosiery: "standaloneHosiery",
  skirtwear: "hosieryApparel",
  pantyhose: "pantyhose",
  ankle: "ankleSocks",
  knee_high: "kneehighs",
  over_knee: "overthekneeSocks",
  thigh_high: "thighhighs",
  hosiery_top: "hosieryTop",
  hosiery_bodysuit: "hosieryBodysuit",
  hosiery_skirt: "hosierySkirt",
  hosiery_dress: "hosieryDress",
};
export const glossNames = {
  matte: "matte",
  subtle: "subtleSheen",
  satin: "satinSheen",
  high: "highShine",
  oily: "wetlookShine",
};
export const fiberNames: OptionMap = {
  nylon: "polyamideNylon",
  elastane: "elastane",
  polyester: "polyester",
  cotton: "cotton",
  wool: "wool",
  cashmere: "cashmere",
  acrylic: "acrylic",
  viscose: "viscose",
  modal: "modal",
  silk: "silk",
};
export const dimensionNames = {
  unknown: "notDocumented",
  available: "dimensionExists",
  absent: "noSuchSpecificationDimension",
};
const state = {
  yes: "yes",
  no: "no",
  unknown: "unknown",
  not_applicable: "notApplicable",
};
const rank = { low: "low", medium: "medium", high: "high" };
const fasteners = {
  none: "noFastener",
  snap: "snap",
  button: "button",
  other: "other",
  unknown: "unknown",
};
export const patterns = {
  none: "solid",
  polka_dot: "polkaDot",
  stripe: "stripe",
  check: "check",
  floral: "floral",
  geometric: "geometric",
  animal: "animalPrint",
  other: "other",
};
export const seasons = {
  spring: "spring",
  summer: "summer",
  autumn: "autumn",
  winter: "winter",
};
export const features = {
  added_skirt: "withAttachedSkirtPanel",
  integrated_legs: "withIntegratedHosieryLegs",
};
export const descriptionFields: Field[] = [
  [
    "sheerness",
    "sheerness",
    { sheer: "sheer", semi_sheer: "semisheer", opaque: "opaque" },
  ],
  ["denier", "labeledDenier", "number"],
  ["thicknessLabel", "brandThicknessDescription"],
  ["fleece", "fleeceLined", state],
  [
    "fleeceGrade",
    "fleeceThickness",
    { light: "lightFleece", medium: "mediumFleece", heavy: "heavyFleece" },
  ],
  ["silkiness", "silkiness", rank],
  ["softness", "softness", rank],
  [
    "gender",
    "genderPositioning",
    { male: "men", female: "women", unisex: "unisex" },
  ],
  ["fabricStructure", "fabricStructure"],
  ["temperatureMinC", "recommendedMinimumTemperatureC", "number"],
  ["temperatureMaxC", "recommendedMaximumTemperatureC", "number"],
  ["temperatureConditions", "temperatureConditions"],
];
export const designFields: Field[] = [
  ["fixationMethod", "fasteningMethod"],
  ["waistband", "waistband"],
  ["neckline", "neckline"],
  ["sleeveLength", "sleeveLength"],
  ["hem", "hem"],
  ["lowerBodyCoverage", "lowerbodyCoverage"],
  ["legLength", "legLength"],
  ["skirtLength", "skirtLength"],
  ["skirtShape", "skirtShape"],
  ["bodiceConnection", "bodiceConnection"],
  ["skirtLining", "skirtLining", state],
  [
    "footEnd",
    "hosieryLegEnding",
    {
      covered: "coveredFoot",
      open_toe: "openToe",
      stirrup: "stirrup",
      footless: "footless",
    },
  ],
  ["toePost", "toePost", state],
  [
    "footShape",
    "footShape",
    { shaped: "shapedFoot", unshaped: "unshapedFoot", unknown: "unknown" },
  ],
  ["toeReinforcement", "reinforcedToe", state],
  ["pantySectionThickening", "reinforcedBoxerBriefSection", state],
  ["gussetThickening", "reinforcedGusset", state],
  ["gussetLining", "gussetLining", state],
];
export const gussetFields: Field[] = [
  ["presence", "gussetConstructionPresent", state],
  [
    "bottomCoverage",
    "gussetBaseCoverage",
    {
      covered: "fullCoverage",
      open: "fixedOpenGusset",
      openable: "openableCoverage",
      unknown: "unknown",
    },
  ],
  ["frontOpening", "frontOpening", state],
  [
    "frontDirection",
    "frontOpeningDirection",
    {
      vertical: "vertical",
      horizontal: "horizontal",
      diagonal: "diagonal",
      unknown: "unknown",
    },
  ],
  ["pouch", "pouch", state],
  ["pouchShape", "pouchShape"],
  ["bottomFastener", "gussetBaseFastener", fasteners],
  ["frontFastener", "frontOpeningFastener", fasteners],
  ["singleLine", "singleseamGusset", state],
  ["t", "tGusset", state],
  ["seamless", "seamlessGusset", state],
  ["rear", "extendedBackGusset", state],
  ["butterfly", "butterflyGusset", state],
];
export const fitFields = {
  heightMinCm: "minimumHeightCm",
  heightMaxCm: "maximumHeightCm",
  weightMinKg: "minimumWeightKg",
  weightMaxKg: "maximumWeightKg",
} as const;
export type Attr = Record<string, string | number | string[] | undefined>;
export type Fit = Partial<Record<keyof typeof fitFields, number | null>>;
export type Gusset = {
  scope: "product" | "color" | "size" | "variant";
  index: number | null;
  attributes: Attr;
};
export type ProductForm = {
  brandId: string;
  modelNumber: string;
  displayName: string | null;
  categoryCode: string;
  gloss: string | null;
  colorStatus: keyof typeof dimensionNames;
  sizeStatus: keyof typeof dimensionNames;
  description: Attr;
  design: Attr;
  colors: {
    id?: string;
    label: string;
    brandColorCode: string | null;
    gloss: string | null;
  }[];
  sizes: { id?: string; label: string; ranges: Fit[] }[];
  variants: { id?: string; color: number | null; size: number | null }[];
  fibers: { code: string; percent: number | null }[];
  gussets: Gusset[];
  tagIds: string[];
};
export const fresh: ProductForm = {
  brandId: "",
  modelNumber: "",
  displayName: null,
  categoryCode: "",
  gloss: null,
  colorStatus: "unknown",
  sizeStatus: "unknown",
  description: {},
  design: {},
  colors: [],
  sizes: [],
  variants: [],
  fibers: [],
  gussets: [],
  tagIds: [],
};
export const replace = <T>(rows: T[], index: number, row: T) =>
  rows.map((item, i) => (index === i ? row : item));
export const without = <T>(rows: T[], index: number) =>
  rows.filter((_, i) => i !== index);
export function removeOption(
  value: ProductForm,
  kind: "color" | "size" | "variant",
  index: number,
): ProductForm {
  if (kind === "variant")
    return {
      ...value,
      variants: without(value.variants, index),
      gussets: value.gussets
        .filter((row) => row.scope !== kind || row.index !== index)
        .map((row) =>
          row.scope === kind && row.index! > index
            ? { ...row, index: row.index! - 1 }
            : row,
        ),
    };
  const key = kind === "color" ? "colors" : "sizes";
  const statusKey = kind === "color" ? "colorStatus" : "sizeStatus";
  const removed = value.variants
    .map((row, i) => (row[kind] === index ? i : -1))
    .filter((i) => i >= 0)
    .reverse();
  const clean = removed.reduce(
    (current, i) => removeOption(current, "variant", i),
    value,
  );
  return {
    ...clean,
    ...(kind === "color"
      ? { colors: without(clean.colors, index) }
      : { sizes: without(clean.sizes, index) }),
    [statusKey]: clean[key].length === 1 ? "unknown" : clean[statusKey],
    variants: clean.variants.map((row) =>
      row[kind] != null && row[kind] > index
        ? { ...row, [kind]: row[kind] - 1 }
        : row,
    ),
    gussets: clean.gussets
      .filter((row) => row.scope !== kind || row.index !== index)
      .map((row) =>
        row.scope === kind && row.index! > index
          ? { ...row, index: row.index! - 1 }
          : row,
      ),
  };
}
