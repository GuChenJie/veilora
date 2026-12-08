CREATE TYPE "public"."derivative_kind" AS ENUM('thumbnail', 'regular', 'large');--> statement-breakpoint
CREATE TYPE "public"."dimension_status" AS ENUM('unknown', 'available', 'absent');--> statement-breakpoint
CREATE TYPE "public"."eligibility_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."gloss_grade" AS ENUM('matte', 'subtle', 'satin', 'high', 'oily');--> statement-breakpoint
CREATE TYPE "public"."gusset_scope" AS ENUM('product', 'color', 'size', 'variant');--> statement-breakpoint
CREATE TYPE "public"."product_purpose" AS ENUM('worn', 'ai_reference', 'recommended');--> statement-breakpoint
CREATE TYPE "public"."rights_status" AS ENUM('unknown', 'cleared', 'denied');--> statement-breakpoint
CREATE TYPE "public"."content_slot" AS ENUM('public', 'draft');--> statement-breakpoint
CREATE TYPE "public"."source_kind" AS ENUM('original', 'licensed', 'brand', 'external', 'submission', 'ai');--> statement-breakpoint
CREATE TYPE "public"."work_status" AS ENUM('draft', 'published', 'paused');--> statement-breakpoint
CREATE TABLE "work_image_alt" (
	"work_id" uuid NOT NULL,
	"work_text_id" uuid NOT NULL,
	"image_id" uuid NOT NULL,
	"alt_text" text NOT NULL,
	CONSTRAINT "work_image_alt_work_text_id_image_id_pk" PRIMARY KEY("work_text_id","image_id")
);
--> statement-breakpoint
CREATE TABLE "brand_alias" (
	"brand_id" uuid NOT NULL,
	"alias" text NOT NULL,
	CONSTRAINT "brand_alias_brand_id_alias_pk" PRIMARY KEY("brand_id","alias")
);
--> statement-breakpoint
CREATE TABLE "brand" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"display_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hosiery_category" (
	"code" text PRIMARY KEY NOT NULL,
	"parent_code" text
);
--> statement-breakpoint
CREATE TABLE "product_color" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"label" text NOT NULL,
	"brand_color_code" text,
	"gloss" "gloss_grade",
	CONSTRAINT "color_owner" UNIQUE("product_id","id")
);
--> statement-breakpoint
CREATE TABLE "admin_credential" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"login_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role_code" text DEFAULT 'owner' NOT NULL,
	CONSTRAINT "admin_credential_login_name_unique" UNIQUE("login_name")
);
--> statement-breakpoint
CREATE TABLE "image_derivative" (
	"image_id" uuid NOT NULL,
	"kind" "derivative_kind" NOT NULL,
	"storage_key" text NOT NULL,
	"mime" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	CONSTRAINT "image_derivative_image_id_kind_pk" PRIMARY KEY("image_id","kind"),
	CONSTRAINT "image_derivative_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
CREATE TABLE "fiber" (
	"code" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "size_fit_range" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"size_id" uuid NOT NULL,
	"height_min_cm" numeric,
	"height_max_cm" numeric,
	"weight_min_kg" numeric,
	"weight_max_kg" numeric
);
--> statement-breakpoint
CREATE TABLE "product_gusset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"scope" "gusset_scope" NOT NULL,
	"color_id" uuid,
	"size_id" uuid,
	"variant_id" uuid,
	"attributes" jsonb NOT NULL,
	CONSTRAINT "gusset_scope_unique" UNIQUE NULLS NOT DISTINCT("product_id","scope","color_id","size_id","variant_id"),
	CONSTRAINT "gusset_scope_target" CHECK (("product_gusset"."color_id" IS NOT NULL) = ("product_gusset"."scope" = 'color') AND ("product_gusset"."size_id" IS NOT NULL) = ("product_gusset"."scope" = 'size') AND ("product_gusset"."variant_id" IS NOT NULL) = ("product_gusset"."scope" = 'variant'))
);
--> statement-breakpoint
CREATE TABLE "image_product" (
	"work_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"image_id" uuid NOT NULL,
	"work_product_id" uuid NOT NULL,
	"variant_id" uuid,
	CONSTRAINT "image_product_image_id_work_product_id_pk" PRIMARY KEY("image_id","work_product_id")
);
--> statement-breakpoint
CREATE TABLE "work_image_set_item" (
	"work_id" uuid NOT NULL,
	"image_set_id" uuid NOT NULL,
	"image_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "work_image_set_item_image_set_id_image_id_pk" PRIMARY KEY("image_set_id","image_id"),
	CONSTRAINT "work_image_set_position" UNIQUE("image_set_id","position")
);
--> statement-breakpoint
CREATE TABLE "work_image_set" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"slot" "content_slot" NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"cover_image_id" uuid,
	CONSTRAINT "work_image_set_slot" UNIQUE("work_id","slot"),
	CONSTRAINT "work_image_set_owner" UNIQUE("work_id","id")
);
--> statement-breakpoint
CREATE TABLE "work_image" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"original_storage_key" text NOT NULL,
	"mime" text NOT NULL,
	"byte_size" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"source" "source_kind" NOT NULL,
	"source_reference" text,
	"rights" "rights_status" NOT NULL,
	"eligibility" "eligibility_status" DEFAULT 'pending' NOT NULL,
	"public_key" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_image_original_storage_key_unique" UNIQUE("original_storage_key"),
	CONSTRAINT "work_image_public_key_unique" UNIQUE("public_key"),
	CONSTRAINT "work_image_owner" UNIQUE("work_id","id")
);
--> statement-breakpoint
CREATE TABLE "content_operation" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "content_operation_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"work_id" uuid NOT NULL,
	"image_id" uuid,
	"actor_user_id" uuid,
	"action" text NOT NULL,
	"target" text NOT NULL,
	"result" text NOT NULL,
	"reason" text,
	"review_cycle" integer NOT NULL,
	"text_id" uuid,
	"text_revision" integer,
	"image_set_id" uuid,
	"image_set_revision" integer,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_design" (
	"product_id" uuid PRIMARY KEY NOT NULL,
	"attributes" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_fiber" (
	"product_id" uuid NOT NULL,
	"fiber_code" text NOT NULL,
	"percent" numeric,
	CONSTRAINT "product_fiber_product_id_fiber_code_pk" PRIMARY KEY("product_id","fiber_code"),
	CONSTRAINT "fiber_percent_range" CHECK ("product_fiber"."percent" > 0 AND "product_fiber"."percent" <= 100)
);
--> statement-breakpoint
CREATE TABLE "product_scene_tag" (
	"product_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "product_scene_tag_product_id_tag_id_pk" PRIMARY KEY("product_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "hosiery_product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_id" uuid NOT NULL,
	"model_number" text NOT NULL,
	"category_code" text NOT NULL,
	"display_name" text,
	"archived_at" timestamp with time zone,
	"gloss" "gloss_grade",
	"color_dimension_status" "dimension_status" NOT NULL,
	"size_dimension_status" "dimension_status" NOT NULL,
	"description" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "product_brand_model" UNIQUE("brand_id","model_number")
);
--> statement-breakpoint
CREATE TABLE "admin_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "admin_session_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "product_size" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"label" text NOT NULL,
	CONSTRAINT "size_owner" UNIQUE("product_id","id"),
	CONSTRAINT "product_size_label" UNIQUE("product_id","label")
);
--> statement-breakpoint
CREATE TABLE "tag_label" (
	"tag_id" uuid NOT NULL,
	"locale" text NOT NULL,
	"label" text NOT NULL,
	CONSTRAINT "tag_label_tag_id_locale_pk" PRIMARY KEY("tag_id","locale")
);
--> statement-breakpoint
CREATE TABLE "tag" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"group_code" text NOT NULL,
	CONSTRAINT "tag_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "site_user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"public_name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_variant" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"color_id" uuid,
	"size_id" uuid,
	CONSTRAINT "variant_owner" UNIQUE("product_id","id"),
	CONSTRAINT "actual_variant" UNIQUE NULLS NOT DISTINCT("product_id","color_id","size_id")
);
--> statement-breakpoint
CREATE TABLE "work_product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"purpose" "product_purpose" NOT NULL,
	CONSTRAINT "work_product_purpose" UNIQUE("work_id","product_id","purpose"),
	CONSTRAINT "work_product_owner" UNIQUE("work_id","product_id","id")
);
--> statement-breakpoint
CREATE TABLE "work_stats" (
	"work_id" uuid PRIMARY KEY NOT NULL,
	"detail_view_count" bigint DEFAULT 0 NOT NULL,
	"recommendation_click_count" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_tag" (
	"work_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "work_tag_work_id_tag_id_pk" PRIMARY KEY("work_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "work_text" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"slot" "content_slot" NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"title" text NOT NULL,
	"body" text,
	CONSTRAINT "work_text_slot" UNIQUE("work_id","slot"),
	CONSTRAINT "work_text_owner" UNIQUE("work_id","id")
);
--> statement-breakpoint
CREATE TABLE "work" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"publisher_user_id" uuid NOT NULL,
	"status" "work_status" DEFAULT 'draft' NOT NULL,
	"first_published_at" timestamp with time zone,
	"review_cycle" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_publication_time" CHECK ("work"."status" = 'draft' OR "work"."first_published_at" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "work_image_alt" ADD CONSTRAINT "work_image_alt_work_text_id_work_text_id_fk" FOREIGN KEY ("work_text_id") REFERENCES "public"."work_text"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image_alt" ADD CONSTRAINT "alt_same_work_text" FOREIGN KEY ("work_id","work_text_id") REFERENCES "public"."work_text"("work_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image_alt" ADD CONSTRAINT "alt_same_work_image" FOREIGN KEY ("work_id","image_id") REFERENCES "public"."work_image"("work_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_alias" ADD CONSTRAINT "brand_alias_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hosiery_category" ADD CONSTRAINT "hosiery_category_parent_code_hosiery_category_code_fk" FOREIGN KEY ("parent_code") REFERENCES "public"."hosiery_category"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_color" ADD CONSTRAINT "product_color_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_credential" ADD CONSTRAINT "admin_credential_user_id_site_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."site_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_derivative" ADD CONSTRAINT "image_derivative_image_id_work_image_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."work_image"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "size_fit_range" ADD CONSTRAINT "size_fit_range_size_id_product_size_id_fk" FOREIGN KEY ("size_id") REFERENCES "public"."product_size"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_gusset" ADD CONSTRAINT "product_gusset_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_gusset" ADD CONSTRAINT "gusset_same_product_color" FOREIGN KEY ("product_id","color_id") REFERENCES "public"."product_color"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_gusset" ADD CONSTRAINT "gusset_same_product_size" FOREIGN KEY ("product_id","size_id") REFERENCES "public"."product_size"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_gusset" ADD CONSTRAINT "gusset_same_product_variant" FOREIGN KEY ("product_id","variant_id") REFERENCES "public"."product_variant"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_product" ADD CONSTRAINT "image_product_work_product_id_work_product_id_fk" FOREIGN KEY ("work_product_id") REFERENCES "public"."work_product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_product" ADD CONSTRAINT "image_product_same_work" FOREIGN KEY ("work_id","image_id") REFERENCES "public"."work_image"("work_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_product" ADD CONSTRAINT "image_product_same_item" FOREIGN KEY ("work_id","product_id","work_product_id") REFERENCES "public"."work_product"("work_id","product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_product" ADD CONSTRAINT "image_product_same_variant" FOREIGN KEY ("product_id","variant_id") REFERENCES "public"."product_variant"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image_set_item" ADD CONSTRAINT "work_image_set_item_image_set_id_work_image_set_id_fk" FOREIGN KEY ("image_set_id") REFERENCES "public"."work_image_set"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image_set_item" ADD CONSTRAINT "item_same_work_set" FOREIGN KEY ("work_id","image_set_id") REFERENCES "public"."work_image_set"("work_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image_set_item" ADD CONSTRAINT "item_same_work_image" FOREIGN KEY ("work_id","image_id") REFERENCES "public"."work_image"("work_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image_set" ADD CONSTRAINT "work_image_set_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image_set" ADD CONSTRAINT "cover_same_work" FOREIGN KEY ("work_id","cover_image_id") REFERENCES "public"."work_image"("work_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_image" ADD CONSTRAINT "work_image_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_operation" ADD CONSTRAINT "content_operation_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_operation" ADD CONSTRAINT "content_operation_actor_user_id_site_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."site_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_operation" ADD CONSTRAINT "operation_same_work_image" FOREIGN KEY ("work_id","image_id") REFERENCES "public"."work_image"("work_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_design" ADD CONSTRAINT "product_design_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_fiber" ADD CONSTRAINT "product_fiber_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_fiber" ADD CONSTRAINT "product_fiber_fiber_code_fiber_code_fk" FOREIGN KEY ("fiber_code") REFERENCES "public"."fiber"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_scene_tag" ADD CONSTRAINT "product_scene_tag_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_scene_tag" ADD CONSTRAINT "product_scene_tag_tag_id_tag_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tag"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hosiery_product" ADD CONSTRAINT "hosiery_product_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hosiery_product" ADD CONSTRAINT "hosiery_product_category_code_hosiery_category_code_fk" FOREIGN KEY ("category_code") REFERENCES "public"."hosiery_category"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_session" ADD CONSTRAINT "admin_session_admin_user_id_admin_credential_user_id_fk" FOREIGN KEY ("admin_user_id") REFERENCES "public"."admin_credential"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_size" ADD CONSTRAINT "product_size_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tag_label" ADD CONSTRAINT "tag_label_tag_id_tag_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tag"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant" ADD CONSTRAINT "variant_same_product_color" FOREIGN KEY ("product_id","color_id") REFERENCES "public"."product_color"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant" ADD CONSTRAINT "variant_same_product_size" FOREIGN KEY ("product_id","size_id") REFERENCES "public"."product_size"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_product" ADD CONSTRAINT "work_product_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_product" ADD CONSTRAINT "work_product_product_id_hosiery_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."hosiery_product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_stats" ADD CONSTRAINT "work_stats_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_tag" ADD CONSTRAINT "work_tag_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_tag" ADD CONSTRAINT "work_tag_tag_id_tag_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tag"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_text" ADD CONSTRAINT "work_text_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_publisher_user_id_site_user_id_fk" FOREIGN KEY ("publisher_user_id") REFERENCES "public"."site_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_image_set_by_image" ON "work_image_set_item" USING btree ("image_id");--> statement-breakpoint
CREATE INDEX "work_operation_lookup" ON "content_operation" USING btree ("work_id","review_cycle","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "work_tag_filter" ON "work_tag" USING btree ("tag_id","work_id");--> statement-breakpoint
CREATE INDEX "work_publish_order" ON "work" USING btree ("status","first_published_at" DESC NULLS LAST,"id");