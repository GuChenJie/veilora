import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { AdminGuard } from "../auth/admin.guard";
import { AuthModule } from "../auth/auth.module";
import { input } from "../database/input";
import { TagsModule } from "../tags/tags.module";
import { brandDto, productDto } from "./dto/product.dto";
import { ProductsService } from "./products.service";

@Controller("api/admin")
@UseGuards(AdminGuard)
class ProductsController {
  constructor(private readonly products: ProductsService) {}
  @Get("catalog") catalog() {
    return this.products.catalog();
  }
  @Post("brands") brand(@Body() body: unknown) {
    return this.products.saveBrand(input(brandDto, body));
  }
  @Put("brands/:id") updateBrand(
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.products.saveBrand(input(brandDto, body), input(z.uuid(), id));
  }
  @Get("products") list(@Query("q") query: unknown) {
    return this.products.list(
      input(z.string().trim().max(200).default(""), query),
    );
  }
  @Post("products") create(@Body() body: unknown) {
    return this.products.save(input(productDto, body));
  }
  @Get("products/:id") get(@Param("id") id: string) {
    return this.products.get(input(z.uuid(), id));
  }
  @Put("products/:id") update(@Param("id") id: string, @Body() body: unknown) {
    return this.products.save(input(productDto, body), input(z.uuid(), id));
  }
  @Post("products/:id/archive") @HttpCode(204) archive(
    @Param("id") id: string,
  ) {
    return this.products.archive(input(z.uuid(), id));
  }
}

@Module({
  imports: [AuthModule, TagsModule],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
