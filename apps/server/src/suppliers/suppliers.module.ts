import {
  Body,
  Controller,
  Delete,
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
import { supplierDto } from "./dto/supplier.dto";
import { SuppliersService } from "./suppliers.service";

@Controller("api/admin/suppliers")
@UseGuards(AdminGuard)
class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}
  @Get() list(@Query("q") query: unknown) {
    return this.suppliers.list(
      input(z.string().trim().max(200).default(""), query),
    );
  }
  @Get("product-options") productOptions() {
    return this.suppliers.productOptions();
  }
  @Post() create(@Body() body: unknown) {
    return this.suppliers.save(input(supplierDto, body));
  }
  @Get(":id") get(@Param("id") id: string) {
    return this.suppliers.get(input(z.uuid(), id));
  }
  @Put(":id") update(@Param("id") id: string, @Body() body: unknown) {
    return this.suppliers.save(input(supplierDto, body), input(z.uuid(), id));
  }
  @Delete(":id") @HttpCode(204) remove(@Param("id") id: string) {
    return this.suppliers.archive(input(z.uuid(), id));
  }
}

@Module({
  imports: [AuthModule],
  controllers: [SuppliersController],
  providers: [SuppliersService],
})
export class SuppliersModule {}
