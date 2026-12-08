export type OptionMap = Record<string, string>;
export type Field = [
  key: string,
  label: string,
  options?: OptionMap | "number" | "multi",
];
export const categoryNames: OptionMap = {
  independent_hosiery: "独立袜类",
  skirtwear: "丝袜裙装",
  pantyhose: "连裤袜",
  ankle: "踝袜",
  knee_high: "及膝袜",
  over_knee: "过膝袜",
  thigh_high: "大腿袜",
  hosiery_top: "丝袜上衣",
  hosiery_bodysuit: "丝袜连身衣",
  hosiery_skirt: "丝袜半裙",
  hosiery_dress: "丝袜连身裙",
};
export const glossNames = {
  matte: "哑光",
  subtle: "微光",
  satin: "缎面光",
  high: "高光",
  oily: "油亮",
};
export const fiberNames: OptionMap = {
  nylon: "锦纶（尼龙）",
  elastane: "氨纶",
  polyester: "聚酯纤维（涤纶）",
  cotton: "棉",
  wool: "羊毛",
  cashmere: "羊绒",
  acrylic: "腈纶",
  viscose: "粘胶纤维",
  modal: "莫代尔",
  silk: "真丝",
};
export const dimensionNames = {
  unknown: "资料未知",
  available: "有此规格",
  absent: "无此规格维度",
};
const state = {
  yes: "有",
  no: "无",
  unknown: "未知",
  not_applicable: "不适用",
};
const rank = { low: "低", medium: "中", high: "高" };
const fasteners = {
  none: "无开合件",
  snap: "按扣",
  button: "纽扣",
  other: "其他",
  unknown: "未知",
};
export const patterns = {
  none: "无花纹",
  polka_dot: "波点",
  stripe: "条纹",
  check: "格纹",
  floral: "花卉",
  geometric: "几何",
  animal: "动物纹",
  other: "其他",
};
export const seasons = {
  spring: "春",
  summer: "夏",
  autumn: "秋",
  winter: "冬",
};
export const features = {
  added_skirt: "带附加裙摆",
  integrated_legs: "带一体袜腿",
};
export const descriptionFields: Field[] = [
  [
    "sheerness",
    "透肤度",
    { sheer: "明显透肤", semi_sheer: "半透", opaque: "不显肤" },
  ],
  ["denier", "标称 D 数", "number"],
  ["thicknessLabel", "品牌厚薄描述"],
  ["fleece", "是否加绒", state],
  ["fleeceGrade", "加绒程度", { light: "薄绒", medium: "中绒", heavy: "厚绒" }],
  ["silkiness", "丝滑程度", rank],
  ["softness", "柔软度", rank],
  ["gender", "性别定位", { male: "男性", female: "女性", unisex: "男女通用" }],
  ["fabricStructure", "面料结构"],
  ["temperatureMinC", "建议最低温（°C）", "number"],
  ["temperatureMaxC", "建议最高温（°C）", "number"],
  ["temperatureConditions", "适用温度条件"],
];
export const designFields: Field[] = [
  ["fixationMethod", "固定方式"],
  ["waistband", "腰头"],
  ["neckline", "领口"],
  ["sleeveLength", "袖长"],
  ["hem", "衣摆"],
  ["lowerBodyCoverage", "下身覆盖"],
  ["legLength", "裤腿长度"],
  ["skirtLength", "裙长"],
  ["skirtShape", "裙型"],
  ["bodiceConnection", "与上身连接方式"],
  ["skirtLining", "裙身内衬", state],
  [
    "footEnd",
    "袜腿末端",
    { covered: "包脚", open_toe: "露趾", stirrup: "踩脚", footless: "无脚" },
  ],
  ["toePost", "夹趾", state],
  [
    "footShape",
    "脚型",
    { shaped: "有脚型", unshaped: "无脚型", unknown: "未知" },
  ],
  ["toeReinforcement", "脚尖加固", state],
  ["pantySectionThickening", "四角裤身加厚", state],
  ["gussetThickening", "裆部加厚", state],
  ["gussetLining", "裆衬", state],
];
export const gussetFields: Field[] = [
  ["presence", "是否有裆部结构", state],
  [
    "bottomCoverage",
    "裆底覆盖",
    {
      covered: "完整覆盖",
      open: "固定开裆",
      openable: "可开合覆盖",
      unknown: "未知",
    },
  ],
  ["frontOpening", "前部开口", state],
  [
    "frontDirection",
    "前口方向",
    { vertical: "竖向", horizontal: "横向", diagonal: "斜向", unknown: "未知" },
  ],
  ["pouch", "囊袋", state],
  ["pouchShape", "囊袋形态"],
  ["bottomFastener", "裆底开合件", fasteners],
  ["frontFastener", "前口开合件", fasteners],
  ["singleLine", "一线裆", state],
  ["t", "T 裆", state],
  ["seamless", "无缝裆", state],
  ["rear", "西瓜裆（后加裆）", state],
  ["butterfly", "蝴蝶裆", state],
];
export const fitFields = {
  heightMinCm: "最低身高 cm",
  heightMaxCm: "最高身高 cm",
  weightMinKg: "最低体重 kg",
  weightMaxKg: "最高体重 kg",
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
