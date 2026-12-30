import { hashPassword, validatePasswordPolicy } from "../auth/password";
import { vocabulary } from "../tags/vocabulary";
import { categoryRows, fiberCodes } from "../products/catalog";
import { createDataSource } from "./data-source";
import {
  categories,
  credentials,
  fibers,
  tagLabels,
  tags,
  users,
  works,
} from "./entities";

async function main() {
  const database = await createDataSource().initialize();
  try {
    await database.manager.transaction(async (tx) => {
      await tx.query("SELECT pg_advisory_xact_lock(93156609)");
      if (!(await tx.getRepository(credentials).exists())) {
        if (
          (await tx.getRepository(users).exists()) ||
          (await tx.getRepository(works).exists())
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
        if (
          validatePasswordPolicy(password) !== null &&
          !(allowDefault && password === "admin")
        )
          throw new Error(
            "Set INITIAL_ADMIN_PASSWORD to 8-128 ASCII characters with uppercase, lowercase, number, and special character, with no whitespace",
          );
        const owner = await tx
          .getRepository(users)
          .insert({ publicName: "Veilora" });
        await tx.getRepository(credentials).insert({
          userId: owner.identifiers[0].id,
          loginName: "admin",
          passwordHash: await hashPassword(password),
        });
      }
      for (const [code, parentCode] of categoryRows)
        await tx
          .getRepository(categories)
          .createQueryBuilder()
          .insert()
          .values({ code, parentCode })
          .orIgnore()
          .execute();
      await tx
        .getRepository(fibers)
        .createQueryBuilder()
        .insert()
        .values(fiberCodes.map((code) => ({ code })))
        .orIgnore()
        .execute();
      for (const [code, zh, en] of vocabulary) {
        await tx
          .getRepository(tags)
          .createQueryBuilder()
          .insert()
          .values({ code, groupCode: code.split(".")[0] })
          .orIgnore()
          .execute();
        const tag = await tx.getRepository(tags).findOneByOrFail({ code });
        await tx
          .getRepository(tagLabels)
          .createQueryBuilder()
          .insert()
          .values([
            { tagId: tag.id, locale: "zh-CN", label: zh },
            { tagId: tag.id, locale: "en", label: en },
          ])
          .orIgnore()
          .execute();
      }
    });
  } finally {
    await database.destroy();
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
