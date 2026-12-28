import {
  Global,
  Injectable,
  Module,
  OnApplicationShutdown,
} from "@nestjs/common";
import type { EntityManager } from "typeorm";
import { createDataSource } from "./data-source";

export type Transaction = EntityManager;

@Injectable()
export class Database implements OnApplicationShutdown {
  private readonly dataSource = createDataSource();
  readonly manager = this.dataSource.manager;

  async initialize() {
    await this.dataSource.initialize();
    return this;
  }

  read<T>(callback: (tx: EntityManager) => Promise<T>) {
    return this.manager.transaction("REPEATABLE READ", async (tx) => {
      await tx.query("SET TRANSACTION READ ONLY");
      return callback(tx);
    });
  }

  async onApplicationShutdown() {
    if (this.dataSource.isInitialized) await this.dataSource.destroy();
  }
}

@Global()
@Module({
  providers: [
    { provide: Database, useFactory: () => new Database().initialize() },
  ],
  exports: [Database],
})
export class DatabaseModule {}
