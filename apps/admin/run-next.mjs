import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

// Next.js reads its listening port before it loads the app's .env files.
let port = process.env.PORT;
if (port === undefined) {
  try {
    const envFile = new URL(".env", import.meta.url);
    port = parseEnv(readFileSync(envFile, "utf8")).PORT;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

const next = fileURLToPath(
  new URL("node_modules/next/dist/bin/next", import.meta.url),
);
const [command, ...args] = process.argv.slice(2);
const child = spawn(
  process.execPath,
  [
    next,
    command,
    "--port",
    port ?? "45172",
    "--hostname",
    "127.0.0.1",
    ...args,
  ],
  { stdio: "inherit" },
);
child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
