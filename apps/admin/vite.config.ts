import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["PORT", "API_INTERNAL_ORIGIN"]);
  const apiOrigin = env.API_INTERNAL_ORIGIN ?? "http://127.0.0.1:4301";
  return {
    server: {
      host: "127.0.0.1",
      port: Number(env.PORT ?? 4302),
      strictPort: true,
      proxy: {
        "/api/admin": apiOrigin,
        "/api/public/tags": apiOrigin,
      },
    },
  };
});
