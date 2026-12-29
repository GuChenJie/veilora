import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./database/database.module";
import { ProductsModule } from "./products/products.module";
import { TagsModule } from "./tags/tags.module";
import { SuppliersModule } from "./suppliers/suppliers.module";
import { WorksModule } from "./works/works.module";

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    TagsModule,
    ProductsModule,
    SuppliersModule,
    WorksModule,
  ],
})
export class AppModule {}
