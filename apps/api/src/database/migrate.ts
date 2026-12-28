import { createDataSource } from "./data-source";

async function main() {
  const dataSource = await createDataSource().initialize();
  try {
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
