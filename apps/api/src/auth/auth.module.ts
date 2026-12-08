import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { input } from "../database/input";
import { AdminGuard, type AdminRequest } from "./admin.guard";
import { AuthService } from "./auth.service";

@Controller("api/admin/session")
class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post()
  @HttpCode(200)
  login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.auth.checkOrigin(req);
    const { loginName, password } = input(
      z.strictObject({
        loginName: z.string().max(64),
        password: z.string().max(256),
      }),
      body,
    );
    return this.auth.login(loginName, password, res);
  }
  @Get() @UseGuards(AdminGuard) current(@Req() req: AdminRequest) {
    return req.admin;
  }
  @Post("logout")
  @HttpCode(204)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.auth.checkOrigin(req);
    return this.auth.logout(req, res);
  }
}

@Module({
  controllers: [AuthController],
  providers: [AuthService, AdminGuard],
  exports: [AdminGuard, AuthService],
})
export class AuthModule {}
