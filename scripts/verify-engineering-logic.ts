import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computeQualityReport } from "../src/lib/engineering/quality";
import { buildArchitectureNotes } from "../src/lib/engineering/architecture";
import { generateFixPlan } from "../src/lib/engineering/fixplan";
import { generatePrDraft } from "../src/lib/engineering/prdraft";
import type { IssueBrief } from "../src/lib/engineering/types";

const issueBrief = JSON.parse(
  readFileSync(
    join(process.cwd(), "fixtures/sample-engineering-brief.json"),
    "utf8",
  ),
) as IssueBrief;

const title = "Hydration mismatch on /dashboard";
const architecture = buildArchitectureNotes(issueBrief, title);
const qualitySeed = computeQualityReport(issueBrief, null);
const fixPlan = generateFixPlan(issueBrief, architecture, qualitySeed, title);
const quality = computeQualityReport(issueBrief, fixPlan);
const prDraft = generatePrDraft(issueBrief, architecture, fixPlan, title);

const triggeredIds = quality.flags
  .filter((f) => f.triggered)
  .map((f) => f.id)
  .sort();

const expectedFlagIds = [
  "high_stakes_change",
  "missing_repro",
  "speculative_api",
  "undocumented_assumption",
];

for (const id of expectedFlagIds) {
  if (!triggeredIds.includes(id)) {
    throw new Error(
      `Expected quality flag ${id} to trigger, got: ${triggeredIds.join(",")}`,
    );
  }
}

if (issueBrief.reproductionSteps.length !== 0) {
  throw new Error("Sample brief must leave reproductionSteps empty");
}

if (!architecture.components.some((c) => c.name.includes("last-synced"))) {
  throw new Error("Architecture should cite named last-synced file");
}

if (architecture.undocumentedAreas.length < 2) {
  throw new Error("Expected undocumented/missing areas from gaps/env");
}

if (fixPlan.steps.length < 4) {
  throw new Error("Expected multi-step fix plan");
}

if (!fixPlan.steps.some((s) => s.requiresHumanApproval)) {
  throw new Error("High-stakes sample must include approval-gated steps");
}

if (!prDraft.requiresHumanApproval) {
  throw new Error("PR draft must require human approval");
}

if (!prDraft.groundedIn.some((g) => /stack=/i.test(g))) {
  throw new Error("PR draft must cite stack grounding");
}

if (
  !fixPlan.verification.some((v) =>
    /Request reproduction|Re-run/i.test(v),
  )
) {
  throw new Error("Verification must acknowledge missing or present repro");
}

console.log(
  JSON.stringify(
    {
      ok: true,
      triggeredFlags: triggeredIds,
      qualitySeverity: quality.overallSeverity,
      qualityScore: quality.score,
      architectureComponents: architecture.components.map((c) => c.name),
      fixSteps: fixPlan.steps.length,
      approvalSteps: fixPlan.steps.filter((s) => s.requiresHumanApproval)
        .length,
      prTitle: prDraft.title,
    },
    null,
    2,
  ),
);
