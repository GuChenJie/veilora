import type { MigrationInterface, QueryRunner } from "typeorm";

export class SupplierManagement1798560000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
CREATE TYPE "public"."supplier_kind" AS ENUM ('factory', 'factory_and_trade', 'ecommerce_company', 'trading_company', 'brand_owner', 'distributor', 'wholesaler', 'agent', 'individual_business', 'other');
CREATE TYPE "public"."dropship_scope" AS ENUM ('none', 'domestic', 'international', 'domestic_and_international');
CREATE TABLE "supplier" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "kind" "supplier_kind" NOT NULL,
  "dropship_scope" "dropship_scope" NOT NULL DEFAULT 'none',
  "dropship_domestic_address" text,
  "dropship_international_address" text,
  "platform" text NOT NULL DEFAULT '1688',
  "platform_shop_url" text,
  "platform_years" integer,
  "supplier_rating" text,
  "platform_badge" text,
  "main_business" text,
  "legal_name" text,
  "founded_on" date,
  "legal_representative" text,
  "enterprise_status" text,
  "area_sqm" numeric,
  "employee_count" integer,
  "production_employee_count" integer,
  "equipment_count" integer,
  "equipment_summary" text,
  "core_materials" text,
  "warehouse_province" text,
  "online_platform_count" integer,
  "oem_percent" numeric,
  "odm_percent" numeric,
  "rd_engineer_count" integer,
  "annual_new_style_count" integer,
  "sample_lead_days" integer,
  "quality_inspection_type" text,
  "province" text,
  "city" text,
  "district" text,
  "address" text,
  "contact_name" text,
  "contact_phone" text,
  "contact_wechat" text,
  "notes" text,
  "archived_at" timestamptz,
  CONSTRAINT "supplier_platform_years_nonnegative" CHECK ("platform_years" IS NULL OR "platform_years" >= 0),
  CONSTRAINT "supplier_counts_nonnegative" CHECK (("employee_count" IS NULL OR "employee_count" >= 0) AND ("online_platform_count" IS NULL OR "online_platform_count" >= 0) AND ("production_employee_count" IS NULL OR "production_employee_count" >= 0) AND ("equipment_count" IS NULL OR "equipment_count" >= 0) AND ("rd_engineer_count" IS NULL OR "rd_engineer_count" >= 0) AND ("annual_new_style_count" IS NULL OR "annual_new_style_count" >= 0) AND ("sample_lead_days" IS NULL OR "sample_lead_days" >= 0)),
  CONSTRAINT "supplier_rates_range" CHECK (("oem_percent" IS NULL OR "oem_percent" BETWEEN 0 AND 100) AND ("odm_percent" IS NULL OR "odm_percent" BETWEEN 0 AND 100))
);
CREATE TABLE "product_supplier" (
  "product_id" uuid NOT NULL REFERENCES "hosiery_product"("id") ON DELETE CASCADE,
  "supplier_id" uuid NOT NULL REFERENCES "supplier"("id") ON DELETE RESTRICT,
  "supplier_sku" text,
  "source_url" text,
  "min_order_quantity" integer,
  "quote_price" numeric,
  "currency" text,
  "lead_time_days" integer,
  "is_primary" boolean NOT NULL DEFAULT false,
  "notes" text,
  PRIMARY KEY ("product_id", "supplier_id"),
  CONSTRAINT "product_supplier_values_nonnegative" CHECK (("min_order_quantity" IS NULL OR "min_order_quantity" >= 0) AND ("quote_price" IS NULL OR "quote_price" >= 0) AND ("lead_time_days" IS NULL OR "lead_time_days" >= 0))
);
CREATE INDEX "product_supplier_supplier" ON "product_supplier"("supplier_id");
CREATE UNIQUE INDEX "product_supplier_one_primary" ON "product_supplier"("product_id") WHERE "is_primary";
`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(
      `DROP TABLE "product_supplier", "supplier"; DROP TYPE "public"."dropship_scope", "public"."supplier_kind"`,
    );
  }
}
