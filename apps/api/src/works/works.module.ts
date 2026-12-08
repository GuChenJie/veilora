import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Module,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Request } from "express";
import { z } from "zod";
import { AdminGuard, type AdminRequest } from "../auth/admin.guard";
import { AuthModule } from "../auth/auth.module";
import { input } from "../database/input";
import { ProductsModule } from "../products/products.module";
import { TagsModule } from "../tags/tags.module";
import {
  eventDto,
  id,
  imageDto,
  imageReviewDto,
  kindDto,
  linkDto,
  publishDto,
  reviewDto,
  setDto,
  textDto,
} from "./dto/work.dto";
import { MediaService, maxUploadBytes } from "./media.service";
import { PublicWorksService } from "./public-works.service";
import { WorkEditorService } from "./work-editor.service";

@Controller("api/admin/works")
@UseGuards(AdminGuard)
class WorkEditorController {
  constructor(private readonly editor: WorkEditorService) {}
  @Post() create(@Req() req: AdminRequest) {
    return this.editor.create(req.admin.userId);
  }
  @Get() list() {
    return this.editor.list();
  }
  @Get(":id") get(@Param("id") workId: string) {
    return this.editor.get(input(id, workId));
  }
  @Put(":id/text")
  @HttpCode(204)
  text(@Param("id") workId: string, @Body() body: unknown) {
    return this.editor.saveText(input(id, workId), input(textDto, body));
  }
  @Put(":id/image-set")
  @HttpCode(204)
  set(@Param("id") workId: string, @Body() body: unknown) {
    return this.editor.saveSet(input(id, workId), input(setDto, body));
  }
  @Post(":id/images")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: {
        fileSize: maxUploadBytes,
        files: 1,
        fields: 3,
        fieldSize: 1024,
      },
    }),
  )
  upload(
    @Param("id") workId: string,
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.editor.upload(
      input(id, workId),
      file?.buffer,
      input(imageDto, {
        ...body,
        sourceReference: body.sourceReference || null,
      }),
    );
  }
  @Get(":id/images/:image/original")
  @Header("Cache-Control", "private, no-store")
  original(@Param("id") workId: string, @Param("image") imageId: string) {
    return this.editor.original(input(id, workId), input(id, imageId));
  }
  @Put(":id/images/:image")
  @HttpCode(204)
  updateImage(
    @Param("id") workId: string,
    @Param("image") imageId: string,
    @Body() body: unknown,
  ) {
    return this.editor.updateImage(
      input(id, workId),
      input(id, imageId),
      input(imageDto, body),
    );
  }
  @Post(":id/images/:image/review")
  @HttpCode(204)
  imageReview(
    @Param("id") workId: string,
    @Param("image") imageId: string,
    @Req() req: AdminRequest,
    @Body() body: unknown,
  ) {
    return this.editor.reviewImage(
      input(id, workId),
      input(id, imageId),
      req.admin.userId,
      input(imageReviewDto, body).result,
    );
  }
  @Put(":id/associations")
  @HttpCode(204)
  links(@Param("id") workId: string, @Body() body: unknown) {
    return this.editor.links(input(id, workId), input(linkDto, body));
  }
  @Post(":id/review")
  @HttpCode(204)
  review(
    @Param("id") workId: string,
    @Req() req: AdminRequest,
    @Body() body: unknown,
  ) {
    const { target, result } = input(reviewDto, body);
    return this.editor.review(
      input(id, workId),
      req.admin.userId,
      target,
      result,
    );
  }
  @Post(":id/publish")
  @HttpCode(204)
  publish(
    @Param("id") workId: string,
    @Req() req: AdminRequest,
    @Body() body: unknown,
  ) {
    return this.editor.publish(
      input(id, workId),
      req.admin.userId,
      input(publishDto, body).target,
    );
  }
  @Post(":id/pause")
  @HttpCode(204)
  pause(@Param("id") workId: string, @Req() req: AdminRequest) {
    return this.editor.pause(input(id, workId), req.admin.userId);
  }
}

function publicId(value: string) {
  if (!id.safeParse(value).success) throw new NotFoundException();
  return value;
}
@Controller("api/public")
class PublicWorksController {
  constructor(private readonly works: PublicWorksService) {}
  @Get("works") list(@Query() query: unknown) {
    const { page, tag } = input(
      z.strictObject({
        page: z.coerce.number().int().min(1).max(1_000_000).default(1),
        tag: id.optional(),
      }),
      query,
    );
    return this.works.list(page, tag);
  }
  @Get("works/:id") detail(@Param("id") value: string) {
    return this.works.detail(publicId(value));
  }
  @Get("sitemap") sitemap() {
    return this.works.sitemap();
  }
  @Get("media/:key/:kind")
  @Header("Cache-Control", "no-store")
  media(@Param("key") key: string, @Param("kind") kind: string) {
    if (!kindDto.safeParse(kind).success) throw new NotFoundException();
    return this.works.stream(publicId(key), kindDto.parse(kind));
  }
  @Post("works/:id/events")
  @HttpCode(204)
  event(
    @Param("id") value: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    return this.works.event(
      publicId(value),
      input(eventDto, body),
      req.get("user-agent") ?? "",
    );
  }
}

@Module({
  imports: [AuthModule, TagsModule, ProductsModule],
  controllers: [WorkEditorController, PublicWorksController],
  providers: [MediaService, WorkEditorService, PublicWorksService],
})
export class WorksModule {}
