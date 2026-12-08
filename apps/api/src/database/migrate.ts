import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Database } from "./database.module";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const database = new Database();
  try {
    await migrate(database.db, { migrationsFolder: "./drizzle" });
  } finally {
    await database.onApplicationShutdown();
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
