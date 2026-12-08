import { defineConfig, loadEnv } from "vite";
import { resolve } from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, resolve("../.."), "API_INTERNAL_ORIGIN");
  return {
    server: {
      host: "127.0.0.1",
      proxy: {
        "/api/admin": env.API_INTERNAL_ORIGIN ?? "http://127.0.0.1:3001",
        "/api/public/tags": env.API_INTERNAL_ORIGIN ?? "http://127.0.0.1:3001",
      },
    },
  };
});
