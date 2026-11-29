import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computeGapReport } from "../src/lib/compliance/gap";
import { buildControlStatusMatrix } from "../src/lib/compliance/matrix";
import { buildEvidencePackageSummary } from "../src/lib/compliance/package";
import { generateRemediationRoadmap } from "../src/lib/compliance/roadmap";
import type { ComplianceMapping } from "../src/lib/compliance/types";

const mapping = JSON.parse(
  readFileSync(
    join(process.cwd(), "fixtures/sample-compliance-mapping.json"),
    "utf8",
  ),
) as ComplianceMapping;

/** Fixed as-of so stale checks are deterministic relative to fixture dates. */
const asOf = new Date("2026-11-29T00:00:00.000Z");

const gapReport = computeGapReport(mapping, asOf);
const matrix = buildControlStatusMatrix(mapping, gapReport);
const pkg = buildEvidencePackageSummary(mapping, "Sample SOC 2", asOf);
const roadmap = generateRemediationRoadmap(mapping, gapReport, "Sample SOC 2");

const triggeredIds = [
  ...new Set(
    gapReport.flags.filter((f) => f.triggered).map((f) => f.id),
  ),
].sort();

const expectedFlagIds = [
  "incomplete_population",
  "missing_operating_effectiveness",
  "policy_only",
  "stale_evidence",
];

for (const id of expectedFlagIds) {
  if (!triggeredIds.includes(id)) {
    throw new Error(
      `Expected gap flag ${id} to trigger, got: ${triggeredIds.join(",")}`,
    );
  }
}

const staleCc61 = gapReport.flags.find(
  (f) => f.controlId === "CC6.1" && f.id === "stale_evidence" && f.triggered,
);
if (!staleCc61) {
  throw new Error("Expected CC6.1 stale_evidence to trigger");
}

const policyOnly = gapReport.flags.find(
  (f) => f.controlId === "CC6.1" && f.id === "policy_only" && f.triggered,
);
if (!policyOnly) {
  throw new Error("Expected CC6.1 policy_only to trigger");
}

const incomplete = gapReport.flags.find(
  (f) =>
    f.controlId === "CC6.2" &&
    f.id === "incomplete_population" &&
    f.triggered,
);
if (!incomplete) {
  throw new Error("Expected CC6.2 incomplete_population to trigger");
}

const missingOe = gapReport.flags.find(
  (f) =>
    f.controlId === "CC7.1" &&
    f.id === "missing_operating_effectiveness" &&
    f.triggered,
);
if (!missingOe) {
  throw new Error("Expected CC7.1 missing_operating_effectiveness to trigger");
}

if (matrix.summary.unmapped < 1) {
  throw new Error("Expected at least one unmapped catalog control");
}

if (pkg.staleCount < 1) {
  throw new Error("Expected stale items in evidence package");
}

if (pkg.readyCount < 1) {
  throw new Error("Expected at least one ready package item (CC6.3 / CC8.1)");
}

if (roadmap.items.length < 4) {
  throw new Error("Roadmap should include remediation items for triggered flags");
}

if (!roadmap.items.every((i) => i.requiresHumanApproval)) {
  throw new Error("All remediation items must require human approval");
}

console.log(
  JSON.stringify(
    {
      ok: true,
      gapSeverity: gapReport.overallSeverity,
      score: gapReport.score,
      triggeredFlagIds: triggeredIds,
      matrixSummary: matrix.summary,
      packageReady: pkg.readyCount,
      packageStale: pkg.staleCount,
      remediationItems: roadmap.items.length,
    },
    null,
    2,
  ),
);
