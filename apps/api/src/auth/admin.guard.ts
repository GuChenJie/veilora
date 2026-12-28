import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "./auth.service";

export const sessionCookie = "veilora_admin";

export function sessionToken(request: Request) {
  const value = request
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookie}=`))
    ?.split("=")[1];
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export function requireAdminOrigin(request: Request) {
  const expected = process.env.ADMIN_ORIGIN ?? "http://localhost:45172";
  if (request.get("origin") !== expected)
    throw new ForbiddenException("Admin origin not allowed");
}

export type AdminRequest = Request & {
  admin: Awaited<ReturnType<AuthService["requireSession"]>>;
};

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method))
      requireAdminOrigin(request);
    request.admin = await this.auth.requireSession(sessionToken(request));
    return true;
  }
}
