import {
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { Request, Response } from "express";
import { Database } from "../database/database.module";
import { credentials, sessions, users } from "../database/schema";
import { verifyPassword } from "./password";

const sessionCookie = "veilora_admin";
const sessionLength = 8 * 60 * 60 * 1000;
const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const cookieOptions = () => ({
  path: "/api/admin",
  secure: process.env.NODE_ENV === "production",
  httpOnly: true,
  sameSite: "strict" as const,
});

@Injectable()
export class AuthService {
  private attemptWindow = { expires: 0, count: 0 };
  constructor(private readonly database: Database) {}

  checkOrigin(req: Request) {
    const expected = process.env.ADMIN_ORIGIN ?? "http://localhost:5173";
    if (req.get("origin") !== expected)
      throw new ForbiddenException("Admin origin not allowed");
  }
  private cookie(req: Request) {
    const value = req
      .get("cookie")
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${sessionCookie}=`))
      ?.split("=")[1];
    return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
  }
  async login(loginName: string, password: string, res: Response) {
    if (this.attemptWindow.expires <= Date.now())
      this.attemptWindow = { expires: Date.now() + 60_000, count: 0 };
    if (++this.attemptWindow.count > 20)
      throw new HttpException("Too many login attempts", 429);
    const [admin] = await this.database.db
      .select({ id: users.id, passwordHash: credentials.passwordHash })
      .from(credentials)
      .innerJoin(users, eq(users.id, credentials.userId))
      .where(
        and(
          eq(credentials.loginName, loginName),
          eq(credentials.roleCode, "owner"),
          eq(users.active, true),
        ),
      );
    const verified = await verifyPassword(
      password,
      admin?.passwordHash ?? `${"0".repeat(32)}:${"0".repeat(128)}`,
    );
    if (!verified || !admin)
      throw new UnauthorizedException("Invalid credentials");
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + sessionLength);
    await this.database.db
      .insert(sessions)
      .values({
        adminUserId: admin.id,
        tokenHash: tokenHash(token),
        expiresAt,
      });
    res.cookie(sessionCookie, token, {
      ...cookieOptions(),
      expires: expiresAt,
    });
    return { expiresAt };
  }
  async requireSession(req: Request) {
    const token = this.cookie(req);
    if (!token) throw new UnauthorizedException();
    const [session] = await this.database.db
      .select({
        userId: users.id,
        publicName: users.publicName,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .innerJoin(credentials, eq(credentials.userId, sessions.adminUserId))
      .innerJoin(users, eq(users.id, credentials.userId))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash(token)),
          gt(sessions.expiresAt, new Date()),
          isNull(sessions.revokedAt),
          eq(users.active, true),
          eq(credentials.roleCode, "owner"),
        ),
      );
    if (!session) throw new UnauthorizedException();
    return session;
  }
  async logout(req: Request, res: Response) {
    const token = this.cookie(req);
    if (token)
      await this.database.db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.tokenHash, tokenHash(token)));
    res.clearCookie(sessionCookie, cookieOptions());
  }
}
