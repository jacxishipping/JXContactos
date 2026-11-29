import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const result = spawnSync(
  "npx",
  ["--yes", "tsx", join(__dirname, "verify-compliance-logic.ts")],
  { stdio: "inherit", shell: process.platform === "win32" },
);
process.exit(result.status ?? 1);
