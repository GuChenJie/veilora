import type { Language, Product } from "../../site";

const categories: Record<string, [string, string]> = {
  pantyhose: ["连裤袜", "Tights"],
  ankle: ["踝袜", "Ankle hosiery"],
  knee_high: ["及膝袜", "Knee-high hosiery"],
  over_knee: ["过膝袜", "Over-the-knee hosiery"],
  thigh_high: ["大腿袜", "Thigh-high stockings"],
  hosiery_top: ["丝袜上衣", "Hosiery top"],
  hosiery_bodysuit: ["丝袜连身衣", "Hosiery bodysuit"],
  hosiery_skirt: ["丝袜半裙", "Hosiery skirt"],
  hosiery_dress: ["丝袜连身裙", "Hosiery dress"],
};
const labels: Record<string, [string, string]> = {
  category: ["主类别", "Category"],
  gloss: ["光泽度", "Gloss"],
  sheerness: ["透肤度", "Sheerness"],
  denier: ["标称 D 数", "Denier"],
  thicknessLabel: ["品牌厚薄标注", "Brand thickness"],
  fleece: ["加绒", "Fleece"],
  fleeceGrade: ["加绒程度", "Fleece weight"],
  silkiness: ["丝滑程度", "Silkiness"],
  softness: ["柔软度", "Softness"],
  gender: ["性别定位", "Gender"],
  patterns: ["花纹", "Pattern"],
  fabricStructure: ["面料结构", "Fabric structure"],
  seasons: ["适穿季节", "Season"],
  temperatureMinC: ["建议最低温度（°C）", "Suggested min temperature (°C)"],
  temperatureMaxC: ["建议最高温度（°C）", "Suggested max temperature (°C)"],
  temperatureConditions: ["温度适用条件", "Temperature conditions"],
  fixationMethod: ["固定方式", "Hold method"],
  waistband: ["腰头", "Waistband"],
  neckline: ["领口", "Neckline"],
  sleeveLength: ["袖长", "Sleeve length"],
  hem: ["衣摆", "Hem"],
  lowerBodyCoverage: ["下身覆盖", "Lower-body coverage"],
  legLength: ["裤腿长度", "Leg length"],
  skirtLength: ["裙长", "Skirt length"],
  skirtShape: ["裙型", "Skirt shape"],
  bodiceConnection: ["上身连接", "Bodice connection"],
  skirtLining: ["裙身内衬", "Skirt lining"],
  footEnd: ["袜腿末端", "Foot coverage"],
  toePost: ["夹趾", "Toe post"],
  footShape: ["脚型", "Foot shape"],
  toeReinforcement: ["脚尖加固", "Toe reinforcement"],
  pantySectionThickening: ["裤身加厚", "Panty-section reinforcement"],
  gussetThickening: ["裆部加厚", "Gusset reinforcement"],
  gussetLining: ["裆衬", "Gusset lining"],
  extraFeatures: ["附加结构", "Additional features"],
  presence: ["裆部结构", "Gusset"],
  bottomCoverage: ["裆底覆盖", "Gusset coverage"],
  frontOpening: ["前部开口", "Front opening"],
  frontDirection: ["开口方向", "Opening direction"],
  pouch: ["囊袋", "Pouch"],
  pouchShape: ["囊袋形态", "Pouch shape"],
  bottomFastener: ["裆底开合件", "Gusset fastener"],
  frontFastener: ["前口开合件", "Front fastener"],
  singleLine: ["一线裆", "Single-seam gusset"],
  t: ["T 裆", "T gusset"],
  seamless: ["无缝裆", "Seamless gusset"],
  rear: ["后加裆（西瓜裆）", "Rear-panel gusset"],
  butterfly: ["蝴蝶裆", "Butterfly gusset"],
};
const values: Record<string, [string, string]> = {
  matte: ["哑光", "Matte"],
  subtle: ["微光", "Subtle sheen"],
  satin: ["缎面光", "Satin sheen"],
  high: ["高", "High"],
  oily: ["油亮", "Oil gloss"],
  sheer: ["明显透肤", "Sheer"],
  semi_sheer: ["半透", "Semi-sheer"],
  opaque: ["不显肤", "Opaque"],
  yes: ["有", "Yes"],
  no: ["无", "No"],
  low: ["低", "Low"],
  medium: ["中", "Medium"],
  light: ["薄绒", "Light fleece"],
  heavy: ["厚绒", "Heavy fleece"],
  male: ["男性", "Male"],
  female: ["女性", "Female"],
  unisex: ["男女通用", "Unisex"],
  spring: ["春", "Spring"],
  summer: ["夏", "Summer"],
  autumn: ["秋", "Autumn"],
  winter: ["冬", "Winter"],
  none: ["无", "None"],
  polka_dot: ["波点", "Polka dots"],
  stripe: ["条纹", "Stripes"],
  check: ["格纹", "Checks"],
  floral: ["花卉", "Floral"],
  geometric: ["几何", "Geometric"],
  animal: ["动物纹", "Animal print"],
  other: ["其他", "Other"],
  open_toe: ["露趾", "Open toe"],
  stirrup: ["踩脚", "Stirrup"],
  footless: ["无脚", "Footless"],
  shaped: ["有脚型", "Shaped foot"],
  unshaped: ["无脚型", "Unshaped foot"],
  added_skirt: ["带附加裙摆", "Added skirt"],
  integrated_legs: ["带一体袜腿", "Integrated hosiery legs"],
  covered: ["完整覆盖", "Covered"],
  open: ["固定开裆", "Open gusset"],
  openable: ["可开合覆盖", "Openable"],
  vertical: ["竖向", "Vertical"],
  horizontal: ["横向", "Horizontal"],
  diagonal: ["斜向", "Diagonal"],
  snap: ["按扣", "Snap"],
  button: ["纽扣", "Button"],
  nylon: ["锦纶（尼龙）", "Nylon"],
  elastane: ["氨纶", "Elastane"],
  polyester: ["聚酯纤维（涤纶）", "Polyester"],
  cotton: ["棉", "Cotton"],
  wool: ["羊毛", "Wool"],
  cashmere: ["羊绒", "Cashmere"],
  acrylic: ["腈纶", "Acrylic"],
  viscose: ["粘胶纤维", "Viscose"],
  modal: ["莫代尔", "Modal"],
  silk: ["真丝", "Silk"],
};
export function ProductDetails({
  product,
  language,
}: {
  product: Product;
  language: Language;
}) {
  const zh = language === "zh-CN";
  const local = (value: [string, string]) => value[zh ? 0 : 1];
  function show(key: string, value: unknown): string {
    if (
      value == null ||
      value === "" ||
      value === "not_applicable" ||
      value === "unknown"
    )
      return "";
    if (Array.isArray(value))
      return value
        .map((item) => show(key, item))
        .filter(Boolean)
        .join(zh ? "、" : ", ");
    if (key === "category" && typeof value === "string" && categories[value])
      return local(categories[value]);
    if (key === "gloss" && value === "high") return zh ? "高光" : "High gloss";
    if (key === "footEnd" && value === "covered")
      return zh ? "包脚" : "Covered foot";
    if (key === "fleeceGrade" && value === "medium")
      return zh ? "中绒" : "Medium fleece";
    if (typeof value === "string")
      return values[value] ? local(values[value]) : value;
    return typeof value === "number" ? String(value) : "";
  }
  const fields = {
    category: product.category,
    gloss: product.gloss,
    ...product.description,
    ...product.design,
    ...product.gusset,
  };
  const measurements = (
    low: number | null,
    high: number | null,
    unit: string,
  ) =>
    low != null
      ? `${low}${high != null ? `–${high}` : "+"} ${unit}`
      : high != null
        ? `≤${high} ${unit}`
        : "";
  return (
    <article className="product-details">
      <h3>
        {product.brand ? `${product.brand} ` : ""}
        {product.modelNumber}
        {product.name ? ` · ${product.name}` : ""}
      </h3>
      <dl>
        {Object.entries(fields).map(([key, value]) => {
          const text = show(key, value);
          return labels[key] && text ? (
            <div className="attribute" key={key}>
              <dt>{local(labels[key])}</dt>
              <dd>{text}</dd>
            </div>
          ) : null;
        })}
        {!!product.fibers.length && (
          <div className="attribute">
            <dt>{zh ? "材质" : "Materials"}</dt>
            <dd>
              {product.fibers
                .map(
                  ({ code, percent }) =>
                    `${show("fiber", code)}${percent == null ? "" : ` ${percent}%`}`,
                )
                .join(zh ? "、" : ", ")}
            </dd>
          </div>
        )}
      </dl>
      {!!product.variants.length && (
        <>
          <h4>{zh ? "颜色与尺码" : "Colors and sizes"}</h4>
          <ul>
            {product.variants.map((variant) => {
              const differences = Object.entries(variant.gusset)
                .filter(([key, value]) => value !== product.gusset[key])
                .map(([key, value]) =>
                  labels[key] && show(key, value)
                    ? `${local(labels[key])} ${show(key, value)}`
                    : "",
                )
                .filter(Boolean);
              return (
                <li key={variant.id}>
                  {[
                    variant.color,
                    variant.brandColorCode,
                    variant.size,
                    show("gloss", variant.gloss),
                    ...differences,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {variant.ranges.map((range, index) => (
                    <div key={index}>
                      {[
                        measurements(
                          range.heightMinCm,
                          range.heightMaxCm,
                          "cm",
                        ),
                        measurements(
                          range.weightMinKg,
                          range.weightMaxKg,
                          "kg",
                        ),
                      ]
                        .filter(Boolean)
                        .join(" / ")}
                    </div>
                  ))}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </article>
  );
}
