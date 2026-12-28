import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { Request, Response, NextFunction } from "express";
import { AppModule } from "./app.module";

async function bootstrap() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.ADMIN_ORIGIN?.startsWith("https://")
  )
    throw new Error("Production requires an HTTPS ADMIN_ORIGIN");
  const app = await NestFactory.create(AppModule);
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    if (req.path.startsWith("/api/admin/"))
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    next();
  });
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 45171),
    process.env.API_HOST ?? "127.0.0.1",
  );
}
void bootstrap().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
