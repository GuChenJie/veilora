import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "./auth.service";

export type AdminRequest = Request & {
  admin: Awaited<ReturnType<AuthService["requireSession"]>>;
};

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method))
      this.auth.checkOrigin(request);
    request.admin = await this.auth.requireSession(request);
    return true;
  }
}
