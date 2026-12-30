import {
  BadRequestException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { Database } from "../database/database.module";
import { credentials, sessions, users } from "../database/entities";
import {
  hashPassword,
  validatePasswordPolicy,
  verifyPassword,
} from "./password";

const sessionLength = 8 * 60 * 60 * 1000;
const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
@Injectable()
export class AuthService {
  private attemptWindow = { expires: 0, count: 0 };
  constructor(private readonly database: Database) {}

  async login(loginName: string, password: string) {
    if (this.attemptWindow.expires <= Date.now())
      this.attemptWindow = { expires: Date.now() + 60_000, count: 0 };
    if (++this.attemptWindow.count > 20)
      throw new HttpException("Too many login attempts", 429);
    const admin = await this.database.manager
      .getRepository(credentials)
      .createQueryBuilder("credentials")
      .select("users.id", "id")
      .addSelect("credentials.passwordHash", "passwordHash")
      .innerJoin(users.options.name, "users", "users.id = credentials.userId")
      .where("credentials.loginName = :loginName", { loginName })
      .andWhere("credentials.roleCode = 'owner' AND users.active = true")
      .getRawOne<{ id: string; passwordHash: string }>();
    const verified = await verifyPassword(
      password,
      admin?.passwordHash ?? `${"0".repeat(32)}:${"0".repeat(128)}`,
    );
    if (!verified || !admin)
      throw new UnauthorizedException("Invalid credentials");
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + sessionLength);
    await this.database.manager.getRepository(sessions).insert({
      adminUserId: admin.id,
      tokenHash: tokenHash(token),
      expiresAt,
    });
    return { token, expiresAt };
  }
  async requireSession(token: string | null) {
    if (!token) throw new UnauthorizedException();
    const session = await this.database.manager
      .getRepository(sessions)
      .createQueryBuilder("sessions")
      .select("users.id", "userId")
      .addSelect("users.publicName", "publicName")
      .addSelect("sessions.expiresAt", "expiresAt")
      .innerJoin(
        credentials.options.name,
        "credentials",
        "credentials.userId = sessions.adminUserId",
      )
      .innerJoin(users.options.name, "users", "users.id = credentials.userId")
      .where("sessions.tokenHash = :tokenHash", { tokenHash: tokenHash(token) })
      .andWhere("sessions.expiresAt > :now", { now: new Date() })
      .andWhere(
        "sessions.revokedAt IS NULL AND users.active = true AND credentials.roleCode = 'owner'",
      )
      .getRawOne<{ userId: string; publicName: string; expiresAt: Date }>();
    if (!session) throw new UnauthorizedException();
    return session;
  }
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const credential = await this.database.manager
      .getRepository(credentials)
      .findOne({ where: { userId } });
    if (
      !credential ||
      !(await verifyPassword(currentPassword, credential.passwordHash))
    )
      throw new UnauthorizedException("Current password is incorrect");

    const policyError = validatePasswordPolicy(newPassword);
    if (policyError)
      throw new BadRequestException({
        message: "Password does not meet policy",
        errorCode: `PASSWORD_${policyError.toUpperCase()}`,
      });
    if (await verifyPassword(newPassword, credential.passwordHash))
      throw new BadRequestException({
        message: "New password must differ from current password",
        errorCode: "PASSWORD_UNCHANGED",
      });

    const passwordHash = await hashPassword(newPassword);
    await this.database.manager
      .getRepository(credentials)
      .update({ userId }, { passwordHash });
  }

  async logout(token: string | null) {
    if (token)
      await this.database.manager
        .getRepository(sessions)
        .update({ tokenHash: tokenHash(token) }, { revokedAt: new Date() });
  }
}
