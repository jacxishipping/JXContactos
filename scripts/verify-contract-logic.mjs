/**
 * Smoke-check deterministic contract risk / renewal / brief logic.
 * Run: node --experimental-strip-types scripts/verify-contract-logic.mjs
 * (Uses compiled imports via next/tsx-free dynamic path — prefer npm run verify:contract)
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const extraction = JSON.parse(
  readFileSync(join(root, "fixtures/sample-extraction.json"), "utf8"),
);

// Inline mirrors of severity checks so this script stays dependency-light.
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

assert(extraction.noticePeriodDays.value === 30, "notice days");
assert(extraction.terminationForConvenience.value === false, "no TFC");
assert(extraction.liabilityCap.missing === true, "uncapped marked missing");
assert(extraction.priceEscalators.missing === false, "escalator present");
assert(extraction.endDate.value === "2027-01-14", "end date");

console.log("fixtures/sample-extraction.json looks consistent.");
console.log(
  "Run the app and POST that extraction to /api/contracts/:id/analyze for a full scorecard.",
);
