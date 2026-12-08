import { eq, sql } from "drizzle-orm";
import { hashPassword } from "../auth/password";
import { vocabulary } from "../tags/vocabulary";
import { categoryRows, fiberCodes } from "../products/catalog";
import { Database } from "./database.module";
import {
  categories,
  credentials,
  fibers,
  tagLabels,
  tags,
  users,
  works,
} from "./schema";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const database = new Database();
  try {
    await database.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(93156609)`);
      if (!(await tx.select().from(credentials).limit(1)).length) {
        if (
          (await tx.select().from(users).limit(1)).length ||
          (await tx.select().from(works).limit(1)).length
        )
          throw new Error("Admin can only be initialized on a new instance");
        const allowDefault =
          process.env.ALLOW_DEFAULT_ADMIN_PASSWORD === "true" &&
          process.env.NODE_ENV !== "production" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(
            new URL(process.env.DATABASE_URL!).hostname,
          );
        const password =
          process.env.INITIAL_ADMIN_PASSWORD ?? (allowDefault ? "admin" : "");
        if (password.length < 12 && !(allowDefault && password === "admin"))
          throw new Error(
            "Set INITIAL_ADMIN_PASSWORD (at least 12 characters) before initializing admin",
          );
        const [owner] = await tx
          .insert(users)
          .values({ publicName: "Veilora" })
          .returning();
        await tx
          .insert(credentials)
          .values({
            userId: owner.id,
            loginName: "admin",
            passwordHash: await hashPassword(password),
          });
      }
      for (const [code, parentCode] of categoryRows)
        await tx
          .insert(categories)
          .values({ code, parentCode })
          .onConflictDoNothing();
      await tx
        .insert(fibers)
        .values(fiberCodes.map((code) => ({ code })))
        .onConflictDoNothing();
      for (const [code, zh, en] of vocabulary) {
        await tx
          .insert(tags)
          .values({ code, groupCode: code.split(".")[0] })
          .onConflictDoNothing();
        const [tag] = await tx
          .select({ id: tags.id })
          .from(tags)
          .where(eq(tags.code, code));
        await tx
          .insert(tagLabels)
          .values([
            { tagId: tag.id, locale: "zh-CN", label: zh },
            { tagId: tag.id, locale: "en", label: en },
          ])
          .onConflictDoNothing();
      }
    });
  } finally {
    await database.onApplicationShutdown();
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
