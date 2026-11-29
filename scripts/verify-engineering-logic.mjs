import { spawnSync } from "node:child_process";

const result = spawnSync(
  "npx",
  ["--yes", "tsx", "scripts/verify-engineering-logic.ts"],
  { stdio: "inherit", shell: process.platform === "win32" },
);

process.exit(result.status ?? 1);
