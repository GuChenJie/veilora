import type { MigrationInterface, QueryRunner } from "typeorm";

export class MakeProductBrandOptional1798732800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
ALTER TABLE "hosiery_product" ALTER COLUMN "brand_id" DROP NOT NULL;
`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`
ALTER TABLE "hosiery_product" ALTER COLUMN "brand_id" SET NOT NULL;
`);
  }
}
