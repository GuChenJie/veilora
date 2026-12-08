import { Controller, Get, Module } from "@nestjs/common";
import { TagsService } from "./tags.service";

@Controller("api/public/tags")
class TagsController {
  constructor(private readonly tags: TagsService) {}
  @Get() list() {
    return this.tags.list();
  }
}

@Module({
  controllers: [TagsController],
  providers: [TagsService],
  exports: [TagsService],
})
export class TagsModule {}
