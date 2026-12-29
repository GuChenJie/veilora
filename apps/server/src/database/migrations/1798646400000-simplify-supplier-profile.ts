import type { MigrationInterface, QueryRunner } from "typeorm";

export class SimplifySupplierProfile1798646400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
CREATE TYPE "public"."supplier_legal_entity_type" AS ENUM ('limited_company', 'joint_stock_company', 'sole_proprietorship', 'partnership', 'individual_business', 'branch', 'natural_person', 'other');
ALTER TABLE "supplier" ADD COLUMN "legal_entity_type" "supplier_legal_entity_type";
ALTER TABLE "supplier"
  DROP CONSTRAINT IF EXISTS "supplier_platform_years_nonnegative",
  DROP CONSTRAINT IF EXISTS "supplier_counts_nonnegative",
  DROP CONSTRAINT IF EXISTS "supplier_rates_range",
  DROP COLUMN IF EXISTS "dropship_scope",
  DROP COLUMN IF EXISTS "dropship_domestic_address",
  DROP COLUMN IF EXISTS "dropship_international_address",
  DROP COLUMN IF EXISTS "platform",
  DROP COLUMN IF EXISTS "platform_shop_url",
  DROP COLUMN IF EXISTS "platform_years",
  DROP COLUMN IF EXISTS "supplier_rating",
  DROP COLUMN IF EXISTS "platform_badge",
  DROP COLUMN IF EXISTS "main_business",
  DROP COLUMN IF EXISTS "legal_name",
  DROP COLUMN IF EXISTS "founded_on",
  DROP COLUMN IF EXISTS "legal_representative",
  DROP COLUMN IF EXISTS "enterprise_status",
  DROP COLUMN IF EXISTS "area_sqm",
  DROP COLUMN IF EXISTS "employee_count",
  DROP COLUMN IF EXISTS "production_employee_count",
  DROP COLUMN IF EXISTS "equipment_count",
  DROP COLUMN IF EXISTS "equipment_summary",
  DROP COLUMN IF EXISTS "core_materials",
  DROP COLUMN IF EXISTS "warehouse_province",
  DROP COLUMN IF EXISTS "online_platform_count",
  DROP COLUMN IF EXISTS "oem_percent",
  DROP COLUMN IF EXISTS "odm_percent",
  DROP COLUMN IF EXISTS "rd_engineer_count",
  DROP COLUMN IF EXISTS "annual_new_style_count",
  DROP COLUMN IF EXISTS "sample_lead_days",
  DROP COLUMN IF EXISTS "quality_inspection_type",
  DROP COLUMN IF EXISTS "province",
  DROP COLUMN IF EXISTS "city",
  DROP COLUMN IF EXISTS "district",
  DROP COLUMN IF EXISTS "address",
  DROP COLUMN IF EXISTS "contact_name",
  DROP COLUMN IF EXISTS "contact_phone",
  DROP COLUMN IF EXISTS "contact_wechat";
`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."dropship_scope"`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`
CREATE TYPE "public"."dropship_scope" AS ENUM ('none', 'domestic', 'international', 'domestic_and_international');
ALTER TABLE "supplier"
  ADD COLUMN "dropship_scope" "dropship_scope" NOT NULL DEFAULT 'none',
  ADD COLUMN "dropship_domestic_address" text,
  ADD COLUMN "dropship_international_address" text,
  ADD COLUMN "platform" text NOT NULL DEFAULT '1688',
  ADD COLUMN "platform_shop_url" text,
  ADD COLUMN "platform_years" integer,
  ADD COLUMN "supplier_rating" text,
  ADD COLUMN "platform_badge" text,
  ADD COLUMN "main_business" text,
  ADD COLUMN "legal_name" text,
  ADD COLUMN "founded_on" date,
  ADD COLUMN "legal_representative" text,
  ADD COLUMN "enterprise_status" text,
  ADD COLUMN "area_sqm" numeric,
  ADD COLUMN "employee_count" integer,
  ADD COLUMN "production_employee_count" integer,
  ADD COLUMN "equipment_count" integer,
  ADD COLUMN "equipment_summary" text,
  ADD COLUMN "core_materials" text,
  ADD COLUMN "warehouse_province" text,
  ADD COLUMN "online_platform_count" integer,
  ADD COLUMN "oem_percent" numeric,
  ADD COLUMN "odm_percent" numeric,
  ADD COLUMN "rd_engineer_count" integer,
  ADD COLUMN "annual_new_style_count" integer,
  ADD COLUMN "sample_lead_days" integer,
  ADD COLUMN "quality_inspection_type" text,
  ADD COLUMN "province" text,
  ADD COLUMN "city" text,
  ADD COLUMN "district" text,
  ADD COLUMN "address" text,
  ADD COLUMN "contact_name" text,
  ADD COLUMN "contact_phone" text,
  ADD COLUMN "contact_wechat" text;
ALTER TABLE "supplier" DROP COLUMN "legal_entity_type";
DROP TYPE "public"."supplier_legal_entity_type";
ALTER TABLE "supplier"
  ADD CONSTRAINT "supplier_platform_years_nonnegative" CHECK ("platform_years" IS NULL OR "platform_years" >= 0),
  ADD CONSTRAINT "supplier_counts_nonnegative" CHECK (("employee_count" IS NULL OR "employee_count" >= 0) AND ("online_platform_count" IS NULL OR "online_platform_count" >= 0) AND ("production_employee_count" IS NULL OR "production_employee_count" >= 0) AND ("equipment_count" IS NULL OR "equipment_count" >= 0) AND ("rd_engineer_count" IS NULL OR "rd_engineer_count" >= 0) AND ("annual_new_style_count" IS NULL OR "annual_new_style_count" >= 0) AND ("sample_lead_days" IS NULL OR "sample_lead_days" >= 0)),
  ADD CONSTRAINT "supplier_rates_range" CHECK (("oem_percent" IS NULL OR "oem_percent" BETWEEN 0 AND 100) AND ("odm_percent" IS NULL OR "odm_percent" BETWEEN 0 AND 100));
`);
  }
}
