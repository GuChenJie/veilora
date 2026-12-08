import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

try {
  const config = parseEnv(readFileSync(resolve("../../.env"), "utf8"));
  for (const key of ["API_INTERNAL_ORIGIN", "SITE_ORIGIN"]) {
    if (config[key] !== undefined) process.env[key] ??= config[key];
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const child = spawn(
  process.execPath,
  [resolve("node_modules/next/dist/bin/next"), ...process.argv.slice(2)],
  { stdio: "inherit", env: process.env },
);
child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
