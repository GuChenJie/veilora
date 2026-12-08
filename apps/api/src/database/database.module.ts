import {
  Global,
  Injectable,
  Module,
  OnApplicationShutdown,
} from "@nestjs/common";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

@Injectable()
export class Database implements OnApplicationShutdown {
  private readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });
  readonly db = drizzle(this.pool);
  onApplicationShutdown() {
    return this.pool.end();
  }
}

export type Transaction = Parameters<
  Parameters<Database["db"]["transaction"]>[0]
>[0];

@Global()
@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
