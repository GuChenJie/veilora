import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const stamp = (name: string) => timestamp(name, { withTimezone: true });
export const workStatus = pgEnum("work_status", [
  "draft",
  "published",
  "paused",
]);
export const slot = pgEnum("content_slot", ["public", "draft"]);
export const sourceKind = pgEnum("source_kind", [
  "original",
  "licensed",
  "brand",
  "external",
  "submission",
  "ai",
]);
export const rightsStatus = pgEnum("rights_status", [
  "unknown",
  "cleared",
  "denied",
]);
export const eligibilityStatus = pgEnum("eligibility_status", [
  "pending",
  "approved",
  "rejected",
]);
export const derivativeKind = pgEnum("derivative_kind", [
  "thumbnail",
  "regular",
  "large",
]);
export const glossGrade = pgEnum("gloss_grade", [
  "matte",
  "subtle",
  "satin",
  "high",
  "oily",
]);
export const productPurpose = pgEnum("product_purpose", [
  "worn",
  "ai_reference",
  "recommended",
]);
export const dimensionStatus = pgEnum("dimension_status", [
  "unknown",
  "available",
  "absent",
]);
export const gussetScope = pgEnum("gusset_scope", [
  "product",
  "color",
  "size",
  "variant",
]);

export const users = pgTable("site_user", {
  id: uuid().defaultRandom().primaryKey(),
  publicName: text("public_name").notNull(),
  active: boolean().notNull().default(true),
  createdAt: stamp("created_at").notNull().defaultNow(),
});
export const credentials = pgTable("admin_credential", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id),
  loginName: text("login_name").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  roleCode: text("role_code").notNull().default("owner"),
});
export const sessions = pgTable("admin_session", {
  id: uuid().defaultRandom().primaryKey(),
  adminUserId: uuid("admin_user_id")
    .notNull()
    .references(() => credentials.userId),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: stamp("created_at").notNull().defaultNow(),
  expiresAt: stamp("expires_at").notNull(),
  revokedAt: stamp("revoked_at"),
});
export const works = pgTable(
  "work",
  {
    id: uuid().defaultRandom().primaryKey(),
    publisherUserId: uuid("publisher_user_id")
      .notNull()
      .references(() => users.id),
    status: workStatus().notNull().default("draft"),
    firstPublishedAt: stamp("first_published_at"),
    reviewCycle: integer("review_cycle").notNull().default(0),
    createdAt: stamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("work_publish_order").on(t.status, t.firstPublishedAt.desc(), t.id),
    check(
      "work_publication_time",
      sql`${t.status} = 'draft' OR ${t.firstPublishedAt} IS NOT NULL`,
    ),
  ],
);
export const workTexts = pgTable(
  "work_text",
  {
    id: uuid().defaultRandom().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id),
    slot: slot().notNull(),
    revision: integer().notNull().default(1),
    title: text().notNull(),
    body: text(),
  },
  (t) => [
    unique("work_text_slot").on(t.workId, t.slot),
    unique("work_text_owner").on(t.workId, t.id),
  ],
);
export const images = pgTable(
  "work_image",
  {
    id: uuid().defaultRandom().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id),
    originalKey: text("original_storage_key").notNull().unique(),
    mime: text().notNull(),
    byteSize: integer("byte_size").notNull(),
    width: integer().notNull(),
    height: integer().notNull(),
    source: sourceKind().notNull(),
    sourceReference: text("source_reference"),
    rights: rightsStatus().notNull(),
    eligibility: eligibilityStatus().notNull().default("pending"),
    publicKey: uuid("public_key").unique(),
    createdAt: stamp("created_at").notNull().defaultNow(),
  },
  (t) => [unique("work_image_owner").on(t.workId, t.id)],
);
export const alts = pgTable(
  "work_image_alt",
  {
    workId: uuid("work_id").notNull(),
    textId: uuid("work_text_id")
      .notNull()
      .references(() => workTexts.id, { onDelete: "cascade" }),
    imageId: uuid("image_id").notNull(),
    altText: text("alt_text").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.textId, t.imageId] }),
    foreignKey({
      columns: [t.workId, t.textId],
      foreignColumns: [workTexts.workId, workTexts.id],
      name: "alt_same_work_text",
    }),
    foreignKey({
      columns: [t.workId, t.imageId],
      foreignColumns: [images.workId, images.id],
      name: "alt_same_work_image",
    }),
  ],
);
export const imageSets = pgTable(
  "work_image_set",
  {
    id: uuid().defaultRandom().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id),
    slot: slot().notNull(),
    revision: integer().notNull().default(1),
    coverImageId: uuid("cover_image_id"),
  },
  (t) => [
    unique("work_image_set_slot").on(t.workId, t.slot),
    unique("work_image_set_owner").on(t.workId, t.id),
    foreignKey({
      columns: [t.workId, t.coverImageId],
      foreignColumns: [images.workId, images.id],
      name: "cover_same_work",
    }),
  ],
);
export const imageSetItems = pgTable(
  "work_image_set_item",
  {
    workId: uuid("work_id").notNull(),
    setId: uuid("image_set_id")
      .notNull()
      .references(() => imageSets.id, { onDelete: "cascade" }),
    imageId: uuid("image_id").notNull(),
    position: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.setId, t.imageId] }),
    unique("work_image_set_position").on(t.setId, t.position),
    index("work_image_set_by_image").on(t.imageId),
    foreignKey({
      columns: [t.workId, t.setId],
      foreignColumns: [imageSets.workId, imageSets.id],
      name: "item_same_work_set",
    }),
    foreignKey({
      columns: [t.workId, t.imageId],
      foreignColumns: [images.workId, images.id],
      name: "item_same_work_image",
    }),
  ],
);
export const derivatives = pgTable(
  "image_derivative",
  {
    imageId: uuid("image_id")
      .notNull()
      .references(() => images.id),
    kind: derivativeKind().notNull(),
    storageKey: text("storage_key").notNull().unique(),
    mime: text().notNull(),
    width: integer().notNull(),
    height: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.imageId, t.kind] })],
);
export const workStats = pgTable("work_stats", {
  workId: uuid("work_id")
    .primaryKey()
    .references(() => works.id),
  detailViews: bigint("detail_view_count", { mode: "number" })
    .notNull()
    .default(0),
  recommendationClicks: bigint("recommendation_click_count", { mode: "number" })
    .notNull()
    .default(0),
});
export const operations = pgTable(
  "content_operation",
  {
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id),
    imageId: uuid("image_id"),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    action: text().notNull(),
    target: text().notNull(),
    result: text().notNull(),
    reason: text(),
    reviewCycle: integer("review_cycle").notNull(),
    textId: uuid("text_id"),
    textRevision: integer("text_revision"),
    setId: uuid("image_set_id"),
    setRevision: integer("image_set_revision"),
    occurredAt: stamp("occurred_at").notNull().defaultNow(),
  },
  (t) => [
    index("work_operation_lookup").on(t.workId, t.reviewCycle, t.id.desc()),
    foreignKey({
      columns: [t.workId, t.imageId],
      foreignColumns: [images.workId, images.id],
      name: "operation_same_work_image",
    }),
  ],
);
export const tags = pgTable("tag", {
  id: uuid().defaultRandom().primaryKey(),
  code: text().notNull().unique(),
  groupCode: text("group_code").notNull(),
});
export const tagLabels = pgTable(
  "tag_label",
  {
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id),
    locale: text().notNull(),
    label: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.tagId, t.locale] })],
);
export const workTags = pgTable(
  "work_tag",
  {
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id),
  },
  (t) => [
    primaryKey({ columns: [t.workId, t.tagId] }),
    index("work_tag_filter").on(t.tagId, t.workId),
  ],
);

export const categories = pgTable(
  "hosiery_category",
  { code: text().primaryKey(), parentCode: text("parent_code") },
  (t) => [foreignKey({ columns: [t.parentCode], foreignColumns: [t.code] })],
);
export const brands = pgTable("brand", {
  id: uuid().defaultRandom().primaryKey(),
  displayName: text("display_name").notNull(),
});
export const brandAliases = pgTable(
  "brand_alias",
  {
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id),
    alias: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.brandId, t.alias] })],
);
export const products = pgTable(
  "hosiery_product",
  {
    id: uuid().defaultRandom().primaryKey(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id),
    modelNumber: text("model_number").notNull(),
    categoryCode: text("category_code")
      .notNull()
      .references(() => categories.code),
    displayName: text("display_name"),
    archivedAt: stamp("archived_at"),
    gloss: glossGrade(),
    colorStatus: dimensionStatus("color_dimension_status").notNull(),
    sizeStatus: dimensionStatus("size_dimension_status").notNull(),
    description: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [unique("product_brand_model").on(t.brandId, t.modelNumber)],
);
export const productDesigns = pgTable("product_design", {
  productId: uuid("product_id")
    .primaryKey()
    .references(() => products.id),
  attributes: jsonb().$type<Record<string, unknown>>().notNull(),
});
export const colors = pgTable(
  "product_color",
  {
    id: uuid().defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    label: text().notNull(),
    brandColorCode: text("brand_color_code"),
    gloss: glossGrade(),
  },
  (t) => [unique("color_owner").on(t.productId, t.id)],
);
export const sizes = pgTable(
  "product_size",
  {
    id: uuid().defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    label: text().notNull(),
  },
  (t) => [
    unique("size_owner").on(t.productId, t.id),
    unique("product_size_label").on(t.productId, t.label),
  ],
);
export const fitRanges = pgTable("size_fit_range", {
  id: uuid().defaultRandom().primaryKey(),
  sizeId: uuid("size_id")
    .notNull()
    .references(() => sizes.id, { onDelete: "cascade" }),
  heightMinCm: numeric("height_min_cm", { mode: "number" }),
  heightMaxCm: numeric("height_max_cm", { mode: "number" }),
  weightMinKg: numeric("weight_min_kg", { mode: "number" }),
  weightMaxKg: numeric("weight_max_kg", { mode: "number" }),
});
export const variants = pgTable(
  "product_variant",
  {
    id: uuid().defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    colorId: uuid("color_id"),
    sizeId: uuid("size_id"),
  },
  (t) => [
    unique("variant_owner").on(t.productId, t.id),
    unique("actual_variant")
      .on(t.productId, t.colorId, t.sizeId)
      .nullsNotDistinct(),
    foreignKey({
      columns: [t.productId, t.colorId],
      foreignColumns: [colors.productId, colors.id],
      name: "variant_same_product_color",
    }),
    foreignKey({
      columns: [t.productId, t.sizeId],
      foreignColumns: [sizes.productId, sizes.id],
      name: "variant_same_product_size",
    }),
  ],
);
export const fibers = pgTable("fiber", { code: text().primaryKey() });
export const productFibers = pgTable(
  "product_fiber",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    fiberCode: text("fiber_code")
      .notNull()
      .references(() => fibers.code),
    percent: numeric({ mode: "number" }),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.fiberCode] }),
    check("fiber_percent_range", sql`${t.percent} > 0 AND ${t.percent} <= 100`),
  ],
);
export const gussets = pgTable(
  "product_gusset",
  {
    id: uuid().defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    scope: gussetScope().notNull(),
    colorId: uuid("color_id"),
    sizeId: uuid("size_id"),
    variantId: uuid("variant_id"),
    attributes: jsonb().$type<Record<string, unknown>>().notNull(),
  },
  (t) => [
    unique("gusset_scope_unique")
      .on(t.productId, t.scope, t.colorId, t.sizeId, t.variantId)
      .nullsNotDistinct(),
    foreignKey({
      columns: [t.productId, t.colorId],
      foreignColumns: [colors.productId, colors.id],
      name: "gusset_same_product_color",
    }),
    foreignKey({
      columns: [t.productId, t.sizeId],
      foreignColumns: [sizes.productId, sizes.id],
      name: "gusset_same_product_size",
    }),
    foreignKey({
      columns: [t.productId, t.variantId],
      foreignColumns: [variants.productId, variants.id],
      name: "gusset_same_product_variant",
    }),
    check(
      "gusset_scope_target",
      sql`(${t.colorId} IS NOT NULL) = (${t.scope} = 'color') AND (${t.sizeId} IS NOT NULL) = (${t.scope} = 'size') AND (${t.variantId} IS NOT NULL) = (${t.scope} = 'variant')`,
    ),
  ],
);
export const productTags = pgTable(
  "product_scene_tag",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id),
  },
  (t) => [primaryKey({ columns: [t.productId, t.tagId] })],
);
export const workProducts = pgTable(
  "work_product",
  {
    id: uuid().defaultRandom().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    purpose: productPurpose().notNull(),
  },
  (t) => [
    unique("work_product_purpose").on(t.workId, t.productId, t.purpose),
    unique("work_product_owner").on(t.workId, t.productId, t.id),
  ],
);
export const imageProducts = pgTable(
  "image_product",
  {
    workId: uuid("work_id").notNull(),
    productId: uuid("product_id").notNull(),
    imageId: uuid("image_id").notNull(),
    workProductId: uuid("work_product_id")
      .notNull()
      .references(() => workProducts.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id"),
  },
  (t) => [
    primaryKey({ columns: [t.imageId, t.workProductId] }),
    foreignKey({
      columns: [t.workId, t.imageId],
      foreignColumns: [images.workId, images.id],
      name: "image_product_same_work",
    }),
    foreignKey({
      columns: [t.workId, t.productId, t.workProductId],
      foreignColumns: [
        workProducts.workId,
        workProducts.productId,
        workProducts.id,
      ],
      name: "image_product_same_item",
    }),
    foreignKey({
      columns: [t.productId, t.variantId],
      foreignColumns: [variants.productId, variants.id],
      name: "image_product_same_variant",
    }),
  ],
);
