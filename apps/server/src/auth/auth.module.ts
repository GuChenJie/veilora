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
import {
  AdminGuard,
  requireAdminOrigin,
  sessionCookie,
  sessionToken,
  type AdminRequest,
} from "./admin.guard";
import { AuthService } from "./auth.service";

const cookieOptions = () => ({
  path: "/api/admin",
  secure: process.env.NODE_ENV === "production",
  httpOnly: true,
  sameSite: "strict" as const,
});

@Controller("api/admin/session")
class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post()
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireAdminOrigin(req);
    const { loginName, password } = input(
      z.strictObject({
        loginName: z.string().max(64),
        password: z.string().max(256),
      }),
      body,
    );
    const { token, expiresAt } = await this.auth.login(loginName, password);
    res.cookie(sessionCookie, token, {
      ...cookieOptions(),
      expires: expiresAt,
    });
    return { expiresAt };
  }
  @Get() @UseGuards(AdminGuard) current(@Req() req: AdminRequest) {
    return req.admin;
  }
  @Post("password")
  @HttpCode(204)
  @UseGuards(AdminGuard)
  async changePassword(@Body() body: unknown, @Req() req: AdminRequest) {
    const { currentPassword, newPassword } = input(
      z.strictObject({
        currentPassword: z.string().min(1).max(256),
        newPassword: z.string().min(8).max(128),
      }),
      body,
    );
    await this.auth.changePassword(
      req.admin.userId,
      currentPassword,
      newPassword,
    );
  }
  @Post("logout")
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    requireAdminOrigin(req);
    await this.auth.logout(sessionToken(req));
    res.clearCookie(sessionCookie, cookieOptions());
  }
}

@Module({
  controllers: [AuthController],
  providers: [AuthService, AdminGuard],
  exports: [AdminGuard, AuthService],
})
export class AuthModule {}
