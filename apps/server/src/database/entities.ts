import { EntitySchema, type ValueTransformer } from "typeorm";

// The SQL migrations own constraints and indexes; entity schemas map persisted fields.
export const sourceKind = [
  "original",
  "licensed",
  "brand",
  "external",
  "submission",
  "ai",
] as const;

export const rightsStatus = ["unknown", "cleared", "denied"] as const;

export const derivativeKind = ["thumbnail", "regular", "large"] as const;

export const glossGrade = ["matte", "subtle", "satin", "high", "oily"] as const;

export const productPurpose = ["worn", "ai_reference", "recommended"] as const;

export const dimensionStatus = ["unknown", "available", "absent"] as const;

export const gussetScope = ["product", "color", "size", "variant"] as const;

const numericValue: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

export interface SiteUser {
  id: string;
  publicName: string;
  active: boolean;
  createdAt: Date;
}
export const users = new EntitySchema<SiteUser>({
  name: "SiteUser",
  tableName: "site_user",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    publicName: { type: "text", name: "public_name" },
    active: { type: "boolean", default: true },
    createdAt: {
      type: "timestamptz",
      name: "created_at",
      default: () => "now()",
    },
  },
});

export interface AdminCredential {
  userId: string;
  loginName: string;
  passwordHash: string;
  roleCode: string;
}
export const credentials = new EntitySchema<AdminCredential>({
  name: "AdminCredential",
  tableName: "admin_credential",
  columns: {
    userId: { type: "uuid", primary: true, name: "user_id" },
    loginName: { type: "text", name: "login_name" },
    passwordHash: { type: "text", name: "password_hash" },
    roleCode: { type: "text", default: "owner", name: "role_code" },
  },
});

export interface AdminSession {
  id: string;
  adminUserId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}
export const sessions = new EntitySchema<AdminSession>({
  name: "AdminSession",
  tableName: "admin_session",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    adminUserId: { type: "uuid", name: "admin_user_id" },
    tokenHash: { type: "text", name: "token_hash" },
    createdAt: {
      type: "timestamptz",
      name: "created_at",
      default: () => "now()",
    },
    expiresAt: { type: "timestamptz", name: "expires_at" },
    revokedAt: { type: "timestamptz", name: "revoked_at", nullable: true },
  },
});

export interface Work {
  id: string;
  publisherUserId: string;
  status: "draft" | "published" | "paused";
  firstPublishedAt: Date | null;
  reviewCycle: number;
  createdAt: Date;
}
export const works = new EntitySchema<Work>({
  name: "Work",
  tableName: "work",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    publisherUserId: { type: "uuid", name: "publisher_user_id" },
    status: {
      type: "enum",
      default: "draft",
      enumName: "work_status",
      enum: ["draft", "published", "paused"],
    },
    firstPublishedAt: {
      type: "timestamptz",
      name: "first_published_at",
      nullable: true,
    },
    reviewCycle: { type: "integer", default: 0, name: "review_cycle" },
    createdAt: {
      type: "timestamptz",
      name: "created_at",
      default: () => "now()",
    },
  },
});

export interface WorkText {
  id: string;
  workId: string;
  slot: "public" | "draft";
  revision: number;
  title: string;
  body: string | null;
}
export const workTexts = new EntitySchema<WorkText>({
  name: "WorkText",
  tableName: "work_text",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    workId: { type: "uuid", name: "work_id" },
    slot: { type: "enum", enumName: "content_slot", enum: ["public", "draft"] },
    revision: { type: "integer", default: 1 },
    title: { type: "text" },
    body: { type: "text", nullable: true },
  },
});

export interface WorkImage {
  id: string;
  workId: string;
  originalKey: string;
  mime: string;
  byteSize: number;
  width: number;
  height: number;
  source: "original" | "licensed" | "brand" | "external" | "submission" | "ai";
  sourceReference: string | null;
  rights: "unknown" | "cleared" | "denied";
  eligibility: "pending" | "approved" | "rejected";
  publicKey: string | null;
  createdAt: Date;
}
export const images = new EntitySchema<WorkImage>({
  name: "WorkImage",
  tableName: "work_image",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    workId: { type: "uuid", name: "work_id" },
    originalKey: { type: "text", name: "original_storage_key" },
    mime: { type: "text" },
    byteSize: { type: "integer", name: "byte_size" },
    width: { type: "integer" },
    height: { type: "integer" },
    source: { type: "enum", enumName: "source_kind", enum: [...sourceKind] },
    sourceReference: { type: "text", name: "source_reference", nullable: true },
    rights: {
      type: "enum",
      enumName: "rights_status",
      enum: [...rightsStatus],
    },
    eligibility: {
      type: "enum",
      default: "pending",
      enumName: "eligibility_status",
      enum: ["pending", "approved", "rejected"],
    },
    publicKey: { type: "uuid", name: "public_key", nullable: true },
    createdAt: {
      type: "timestamptz",
      name: "created_at",
      default: () => "now()",
    },
  },
});

export interface WorkImageAlt {
  workId: string;
  textId: string;
  imageId: string;
  altText: string;
}
export const alts = new EntitySchema<WorkImageAlt>({
  name: "WorkImageAlt",
  tableName: "work_image_alt",
  columns: {
    workId: { type: "uuid", name: "work_id" },
    textId: { type: "uuid", primary: true, name: "work_text_id" },
    imageId: { type: "uuid", primary: true, name: "image_id" },
    altText: { type: "text", name: "alt_text" },
  },
});

export interface WorkImageSet {
  id: string;
  workId: string;
  slot: "public" | "draft";
  revision: number;
  coverImageId: string | null;
}
export const imageSets = new EntitySchema<WorkImageSet>({
  name: "WorkImageSet",
  tableName: "work_image_set",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    workId: { type: "uuid", name: "work_id" },
    slot: { type: "enum", enumName: "content_slot", enum: ["public", "draft"] },
    revision: { type: "integer", default: 1 },
    coverImageId: { type: "uuid", name: "cover_image_id", nullable: true },
  },
});

export interface WorkImageSetItem {
  workId: string;
  setId: string;
  imageId: string;
  position: number;
}
export const imageSetItems = new EntitySchema<WorkImageSetItem>({
  name: "WorkImageSetItem",
  tableName: "work_image_set_item",
  columns: {
    workId: { type: "uuid", name: "work_id" },
    setId: { type: "uuid", primary: true, name: "image_set_id" },
    imageId: { type: "uuid", primary: true, name: "image_id" },
    position: { type: "integer" },
  },
});

export interface ImageDerivative {
  imageId: string;
  kind: "thumbnail" | "regular" | "large";
  storageKey: string;
  mime: string;
  width: number;
  height: number;
}
export const derivatives = new EntitySchema<ImageDerivative>({
  name: "ImageDerivative",
  tableName: "image_derivative",
  columns: {
    imageId: { type: "uuid", primary: true, name: "image_id" },
    kind: {
      type: "enum",
      primary: true,
      enumName: "derivative_kind",
      enum: [...derivativeKind],
    },
    storageKey: { type: "text", name: "storage_key" },
    mime: { type: "text" },
    width: { type: "integer" },
    height: { type: "integer" },
  },
});

export interface WorkStats {
  workId: string;
  detailViews: number;
  recommendationClicks: number;
}
export const workStats = new EntitySchema<WorkStats>({
  name: "WorkStats",
  tableName: "work_stats",
  columns: {
    workId: { type: "uuid", primary: true, name: "work_id" },
    detailViews: {
      type: "bigint",
      default: 0,
      name: "detail_view_count",
      transformer: numericValue,
    },
    recommendationClicks: {
      type: "bigint",
      default: 0,
      name: "recommendation_click_count",
      transformer: numericValue,
    },
  },
});

export interface ContentOperation {
  id: number;
  workId: string;
  imageId: string | null;
  actorUserId: string | null;
  action: string;
  target: string;
  result: string;
  reason: string | null;
  reviewCycle: number;
  textId: string | null;
  textRevision: number | null;
  setId: string | null;
  setRevision: number | null;
  occurredAt: Date;
}
export const operations = new EntitySchema<ContentOperation>({
  name: "ContentOperation",
  tableName: "content_operation",
  columns: {
    id: { type: "integer", primary: true, generated: "increment" },
    workId: { type: "uuid", name: "work_id" },
    imageId: { type: "uuid", name: "image_id", nullable: true },
    actorUserId: { type: "uuid", name: "actor_user_id", nullable: true },
    action: { type: "text" },
    target: { type: "text" },
    result: { type: "text" },
    reason: { type: "text", nullable: true },
    reviewCycle: { type: "integer", name: "review_cycle" },
    textId: { type: "uuid", name: "text_id", nullable: true },
    textRevision: { type: "integer", name: "text_revision", nullable: true },
    setId: { type: "uuid", name: "image_set_id", nullable: true },
    setRevision: {
      type: "integer",
      name: "image_set_revision",
      nullable: true,
    },
    occurredAt: {
      type: "timestamptz",
      name: "occurred_at",
      default: () => "now()",
    },
  },
});

export interface Tag {
  id: string;
  code: string;
  groupCode: string;
}
export const tags = new EntitySchema<Tag>({
  name: "Tag",
  tableName: "tag",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    code: { type: "text" },
    groupCode: { type: "text", name: "group_code" },
  },
});

export interface TagLabel {
  tagId: string;
  locale: string;
  label: string;
}
export const tagLabels = new EntitySchema<TagLabel>({
  name: "TagLabel",
  tableName: "tag_label",
  columns: {
    tagId: { type: "uuid", primary: true, name: "tag_id" },
    locale: { type: "text", primary: true },
    label: { type: "text" },
  },
});

export interface WorkTag {
  workId: string;
  tagId: string;
}
export const workTags = new EntitySchema<WorkTag>({
  name: "WorkTag",
  tableName: "work_tag",
  columns: {
    workId: { type: "uuid", primary: true, name: "work_id" },
    tagId: { type: "uuid", primary: true, name: "tag_id" },
  },
});

export interface HosieryCategory {
  code: string;
  parentCode: string | null;
}
export const categories = new EntitySchema<HosieryCategory>({
  name: "HosieryCategory",
  tableName: "hosiery_category",
  columns: {
    code: { type: "text", primary: true },
    parentCode: { type: "text", name: "parent_code", nullable: true },
  },
});

export interface Brand {
  id: string;
  displayName: string;
}
export const brands = new EntitySchema<Brand>({
  name: "Brand",
  tableName: "brand",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    displayName: { type: "text", name: "display_name" },
  },
});

export interface BrandAlias {
  brandId: string;
  alias: string;
}
export const brandAliases = new EntitySchema<BrandAlias>({
  name: "BrandAlias",
  tableName: "brand_alias",
  columns: {
    brandId: { type: "uuid", primary: true, name: "brand_id" },
    alias: { type: "text", primary: true },
  },
});

export interface HosieryProduct {
  id: string;
  brandId: string;
  modelNumber: string;
  categoryCode: string;
  displayName: string | null;
  archivedAt: Date | null;
  gloss: "matte" | "subtle" | "satin" | "high" | "oily" | null;
  colorStatus: "unknown" | "available" | "absent";
  sizeStatus: "unknown" | "available" | "absent";
  description: Record<string, unknown>;
}
export const products = new EntitySchema<HosieryProduct>({
  name: "HosieryProduct",
  tableName: "hosiery_product",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    brandId: { type: "uuid", name: "brand_id" },
    modelNumber: { type: "text", name: "model_number" },
    categoryCode: { type: "text", name: "category_code" },
    displayName: { type: "text", name: "display_name", nullable: true },
    archivedAt: { type: "timestamptz", name: "archived_at", nullable: true },
    gloss: {
      type: "enum",
      nullable: true,
      enumName: "gloss_grade",
      enum: [...glossGrade],
    },
    colorStatus: {
      type: "enum",
      name: "color_dimension_status",
      enumName: "dimension_status",
      enum: [...dimensionStatus],
    },
    sizeStatus: {
      type: "enum",
      name: "size_dimension_status",
      enumName: "dimension_status",
      enum: [...dimensionStatus],
    },
    description: { type: "jsonb", default: {} },
  },
});

export interface ProductDesign {
  productId: string;
  attributes: Record<string, unknown>;
}
export const productDesigns = new EntitySchema<ProductDesign>({
  name: "ProductDesign",
  tableName: "product_design",
  columns: {
    productId: { type: "uuid", primary: true, name: "product_id" },
    attributes: { type: "jsonb" },
  },
});

export interface ProductColor {
  id: string;
  productId: string;
  label: string;
  brandColorCode: string | null;
  gloss: "matte" | "subtle" | "satin" | "high" | "oily" | null;
}
export const colors = new EntitySchema<ProductColor>({
  name: "ProductColor",
  tableName: "product_color",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    productId: { type: "uuid", name: "product_id" },
    label: { type: "text" },
    brandColorCode: { type: "text", name: "brand_color_code", nullable: true },
    gloss: {
      type: "enum",
      nullable: true,
      enumName: "gloss_grade",
      enum: [...glossGrade],
    },
  },
});

export interface ProductSize {
  id: string;
  productId: string;
  label: string;
}
export const sizes = new EntitySchema<ProductSize>({
  name: "ProductSize",
  tableName: "product_size",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    productId: { type: "uuid", name: "product_id" },
    label: { type: "text" },
  },
});

export interface SizeFitRange {
  id: string;
  sizeId: string;
  heightMinCm: number | null;
  heightMaxCm: number | null;
  weightMinKg: number | null;
  weightMaxKg: number | null;
}
export const fitRanges = new EntitySchema<SizeFitRange>({
  name: "SizeFitRange",
  tableName: "size_fit_range",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    sizeId: { type: "uuid", name: "size_id" },
    heightMinCm: {
      type: "numeric",
      name: "height_min_cm",
      nullable: true,
      transformer: numericValue,
    },
    heightMaxCm: {
      type: "numeric",
      name: "height_max_cm",
      nullable: true,
      transformer: numericValue,
    },
    weightMinKg: {
      type: "numeric",
      name: "weight_min_kg",
      nullable: true,
      transformer: numericValue,
    },
    weightMaxKg: {
      type: "numeric",
      name: "weight_max_kg",
      nullable: true,
      transformer: numericValue,
    },
  },
});

export interface ProductVariant {
  id: string;
  productId: string;
  colorId: string | null;
  sizeId: string | null;
}
export const variants = new EntitySchema<ProductVariant>({
  name: "ProductVariant",
  tableName: "product_variant",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    productId: { type: "uuid", name: "product_id" },
    colorId: { type: "uuid", name: "color_id", nullable: true },
    sizeId: { type: "uuid", name: "size_id", nullable: true },
  },
});

export interface Fiber {
  code: string;
}
export const fibers = new EntitySchema<Fiber>({
  name: "Fiber",
  tableName: "fiber",
  columns: {
    code: { type: "text", primary: true },
  },
});

export interface ProductFiber {
  productId: string;
  fiberCode: string;
  percent: number | null;
}
export const productFibers = new EntitySchema<ProductFiber>({
  name: "ProductFiber",
  tableName: "product_fiber",
  columns: {
    productId: { type: "uuid", primary: true, name: "product_id" },
    fiberCode: { type: "text", primary: true, name: "fiber_code" },
    percent: { type: "numeric", nullable: true, transformer: numericValue },
  },
});

export interface ProductGusset {
  id: string;
  productId: string;
  scope: "product" | "color" | "size" | "variant";
  colorId: string | null;
  sizeId: string | null;
  variantId: string | null;
  attributes: Record<string, unknown>;
}
export const gussets = new EntitySchema<ProductGusset>({
  name: "ProductGusset",
  tableName: "product_gusset",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    productId: { type: "uuid", name: "product_id" },
    scope: { type: "enum", enumName: "gusset_scope", enum: [...gussetScope] },
    colorId: { type: "uuid", name: "color_id", nullable: true },
    sizeId: { type: "uuid", name: "size_id", nullable: true },
    variantId: { type: "uuid", name: "variant_id", nullable: true },
    attributes: { type: "jsonb" },
  },
});

export interface ProductSceneTag {
  productId: string;
  tagId: string;
}
export const productTags = new EntitySchema<ProductSceneTag>({
  name: "ProductSceneTag",
  tableName: "product_scene_tag",
  columns: {
    productId: { type: "uuid", primary: true, name: "product_id" },
    tagId: { type: "uuid", primary: true, name: "tag_id" },
  },
});

export const supplierKinds = [
  "factory",
  "factory_and_trade",
  "ecommerce_company",
  "trading_company",
  "brand_owner",
  "distributor",
  "wholesaler",
  "agent",
  "individual_business",
  "other",
] as const;

export const dropshipScopes = [
  "none",
  "domestic",
  "international",
  "domestic_and_international",
] as const;

export interface Supplier {
  id: string;
  name: string;
  kind: (typeof supplierKinds)[number];
  dropshipScope: (typeof dropshipScopes)[number];
  dropshipDomesticAddress: string | null;
  dropshipInternationalAddress: string | null;
  platform: string;
  platformShopUrl: string | null;
  platformYears: number | null;
  supplierRating: string | null;
  platformBadge: string | null;
  mainBusiness: string | null;
  legalName: string | null;
  foundedOn: string | null;
  legalRepresentative: string | null;
  enterpriseStatus: string | null;
  areaSqm: number | null;
  employeeCount: number | null;
  productionEmployeeCount: number | null;
  equipmentCount: number | null;
  equipmentSummary: string | null;
  coreMaterials: string | null;
  warehouseProvince: string | null;
  onlinePlatformCount: number | null;
  oemPercent: number | null;
  odmPercent: number | null;
  rdEngineerCount: number | null;
  annualNewStyleCount: number | null;
  sampleLeadDays: number | null;
  qualityInspectionType: string | null;
  province: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactWechat: string | null;
  notes: string | null;
  archivedAt: Date | null;
}
export const suppliers = new EntitySchema<Supplier>({
  name: "Supplier",
  tableName: "supplier",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    name: { type: "text" },
    kind: { type: "enum", enumName: "supplier_kind", enum: [...supplierKinds] },
    dropshipScope: {
      type: "enum",
      name: "dropship_scope",
      enumName: "dropship_scope",
      enum: [...dropshipScopes],
      default: "none",
    },
    dropshipDomesticAddress: {
      type: "text",
      name: "dropship_domestic_address",
      nullable: true,
    },
    dropshipInternationalAddress: {
      type: "text",
      name: "dropship_international_address",
      nullable: true,
    },
    platform: { type: "text", default: "1688" },
    platformShopUrl: {
      type: "text",
      name: "platform_shop_url",
      nullable: true,
    },
    platformYears: { type: "integer", name: "platform_years", nullable: true },
    supplierRating: { type: "text", name: "supplier_rating", nullable: true },
    platformBadge: { type: "text", name: "platform_badge", nullable: true },
    mainBusiness: { type: "text", name: "main_business", nullable: true },
    legalName: { type: "text", name: "legal_name", nullable: true },
    foundedOn: { type: "date", name: "founded_on", nullable: true },
    legalRepresentative: {
      type: "text",
      name: "legal_representative",
      nullable: true,
    },
    enterpriseStatus: {
      type: "text",
      name: "enterprise_status",
      nullable: true,
    },
    areaSqm: {
      type: "numeric",
      name: "area_sqm",
      nullable: true,
      transformer: numericValue,
    },
    employeeCount: { type: "integer", name: "employee_count", nullable: true },
    productionEmployeeCount: {
      type: "integer",
      name: "production_employee_count",
      nullable: true,
    },
    equipmentCount: {
      type: "integer",
      name: "equipment_count",
      nullable: true,
    },
    equipmentSummary: {
      type: "text",
      name: "equipment_summary",
      nullable: true,
    },
    coreMaterials: { type: "text", name: "core_materials", nullable: true },
    warehouseProvince: {
      type: "text",
      name: "warehouse_province",
      nullable: true,
    },
    onlinePlatformCount: {
      type: "integer",
      name: "online_platform_count",
      nullable: true,
    },
    oemPercent: {
      type: "numeric",
      name: "oem_percent",
      nullable: true,
      transformer: numericValue,
    },
    odmPercent: {
      type: "numeric",
      name: "odm_percent",
      nullable: true,
      transformer: numericValue,
    },
    rdEngineerCount: {
      type: "integer",
      name: "rd_engineer_count",
      nullable: true,
    },
    annualNewStyleCount: {
      type: "integer",
      name: "annual_new_style_count",
      nullable: true,
    },
    sampleLeadDays: {
      type: "integer",
      name: "sample_lead_days",
      nullable: true,
    },
    qualityInspectionType: {
      type: "text",
      name: "quality_inspection_type",
      nullable: true,
    },
    province: { type: "text", nullable: true },
    city: { type: "text", nullable: true },
    district: { type: "text", nullable: true },
    address: { type: "text", nullable: true },
    contactName: { type: "text", name: "contact_name", nullable: true },
    contactPhone: { type: "text", name: "contact_phone", nullable: true },
    contactWechat: { type: "text", name: "contact_wechat", nullable: true },
    notes: { type: "text", nullable: true },
    archivedAt: { type: "timestamptz", name: "archived_at", nullable: true },
  },
});

export interface ProductSupplier {
  productId: string;
  supplierId: string;
  supplierSku: string | null;
  sourceUrl: string | null;
  minOrderQuantity: number | null;
  quotePrice: number | null;
  currency: string | null;
  leadTimeDays: number | null;
  isPrimary: boolean;
  notes: string | null;
}
export const productSuppliers = new EntitySchema<ProductSupplier>({
  name: "ProductSupplier",
  tableName: "product_supplier",
  columns: {
    productId: { type: "uuid", primary: true, name: "product_id" },
    supplierId: { type: "uuid", primary: true, name: "supplier_id" },
    supplierSku: { type: "text", name: "supplier_sku", nullable: true },
    sourceUrl: { type: "text", name: "source_url", nullable: true },
    minOrderQuantity: {
      type: "integer",
      name: "min_order_quantity",
      nullable: true,
    },
    quotePrice: {
      type: "numeric",
      name: "quote_price",
      nullable: true,
      transformer: numericValue,
    },
    currency: { type: "text", nullable: true },
    leadTimeDays: { type: "integer", name: "lead_time_days", nullable: true },
    isPrimary: { type: "boolean", name: "is_primary", default: false },
    notes: { type: "text", nullable: true },
  },
});

export interface WorkProduct {
  id: string;
  workId: string;
  productId: string;
  purpose: "worn" | "ai_reference" | "recommended";
}
export const workProducts = new EntitySchema<WorkProduct>({
  name: "WorkProduct",
  tableName: "work_product",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    workId: { type: "uuid", name: "work_id" },
    productId: { type: "uuid", name: "product_id" },
    purpose: {
      type: "enum",
      enumName: "product_purpose",
      enum: [...productPurpose],
    },
  },
});

export interface ImageProduct {
  workId: string;
  productId: string;
  imageId: string;
  workProductId: string;
  variantId: string | null;
}
export const imageProducts = new EntitySchema<ImageProduct>({
  name: "ImageProduct",
  tableName: "image_product",
  columns: {
    workId: { type: "uuid", name: "work_id" },
    productId: { type: "uuid", name: "product_id" },
    imageId: { type: "uuid", primary: true, name: "image_id" },
    workProductId: { type: "uuid", primary: true, name: "work_product_id" },
    variantId: { type: "uuid", name: "variant_id", nullable: true },
  },
});

export const entities = [
  users,
  credentials,
  sessions,
  works,
  workTexts,
  images,
  alts,
  imageSets,
  imageSetItems,
  derivatives,
  workStats,
  operations,
  tags,
  tagLabels,
  workTags,
  categories,
  brands,
  brandAliases,
  products,
  productDesigns,
  colors,
  sizes,
  fitRanges,
  variants,
  fibers,
  productFibers,
  gussets,
  productTags,
  suppliers,
  productSuppliers,
  workProducts,
  imageProducts,
];
