import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["PORT", "API_INTERNAL_ORIGIN"]);
  const apiOrigin = env.API_INTERNAL_ORIGIN ?? "http://127.0.0.1:45171";
  return {
    server: {
      host: "127.0.0.1",
      port: Number(env.PORT ?? 45172),
      strictPort: true,
      proxy: {
        "/api/admin": apiOrigin,
        "/api/public/tags": apiOrigin,
      },
    },
  };
});
