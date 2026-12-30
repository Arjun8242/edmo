import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) {
  loadEnvFile();
}
const url = new URL(process.env.TEST_DATABASE_URL);
if (
  !url.pathname.endsWith("_test") ||
  url.pathname === new URL(process.env.DATABASE_URL).pathname
) {
  throw Error("Use a separate database ending in _test");
}
process.env.DATABASE_URL = url.href;
for (const [file, ...args] of [
  ["prisma/build/index.js", "migrate", "deploy"],
  ["tsx/dist/cli.mjs", "prisma/seed.ts"],
  ["vitest/vitest.mjs", "run"],
]) {
  const result = spawnSync(
    process.execPath,
    ["node_modules/" + file, ...args],
    { stdio: "inherit" },
  );
  if (result.status !== 0) {
    process.exit(1);
  }
}
