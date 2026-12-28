import "reflect-metadata";
import { join } from "node:path";
import { DataSource } from "typeorm";
import { entities } from "./entities";

export function createDataSource() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  return new DataSource({
    type: "postgres",
    url,
    entities,
    migrations: [join(__dirname, "migrations", "*.js")],
    migrationsTableName: "veilora_migrations",
    synchronize: false,
    migrationsRun: false,
    installExtensions: false,
    uuidExtension: "pgcrypto",
    invalidWhereValuesBehavior: { null: "throw", undefined: "throw" },
  });
}
