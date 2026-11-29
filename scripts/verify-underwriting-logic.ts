import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computeRedFlags } from "../src/lib/underwriting/redflags";
import { generateDecisionMemo } from "../src/lib/underwriting/memo";
import { generateConditions } from "../src/lib/underwriting/conditions";
import { buildComparativeAnalysis } from "../src/lib/underwriting/comparative";
import type { UnderwritingCaseData } from "../src/lib/underwriting/types";

const caseData = JSON.parse(
  readFileSync(
    join(process.cwd(), "fixtures/sample-underwriting-datapoints.json"),
    "utf8",
  ),
) as UnderwritingCaseData;

const title = "Acme Packaging equipment facility";
const redFlags = computeRedFlags(caseData);
const memo = generateDecisionMemo(caseData, redFlags, title);
const conditions = generateConditions(caseData, redFlags, memo, title);
const comparative = buildComparativeAnalysis(caseData, title);

const triggeredIds = redFlags.flags
  .filter((f) => f.triggered)
  .map((f) => f.id)
  .sort();

const expectedFlagIds = [
  "concentration_risk",
  "incomplete_data",
  "outlier_financials",
  "policy_exception",
];

for (const id of expectedFlagIds) {
  if (!triggeredIds.includes(id)) {
    throw new Error(
      `Expected red flag ${id} to trigger, got: ${triggeredIds.join(",")}`,
    );
  }
}

const incomplete = redFlags.flags.find(
  (f) => f.id === "incomplete_data" && f.triggered,
);
if (!incomplete) throw new Error("Expected incomplete_data to trigger");

const outlier = redFlags.flags.find(
  (f) => f.id === "outlier_financials" && f.triggered,
);
if (!outlier) throw new Error("Expected outlier_financials to trigger");

const concentration = redFlags.flags.find(
  (f) => f.id === "concentration_risk" && f.triggered,
);
if (!concentration) throw new Error("Expected concentration_risk to trigger");

const policy = redFlags.flags.find(
  (f) => f.id === "policy_exception" && f.triggered,
);
if (!policy) throw new Error("Expected policy_exception to trigger");

if (!["approve", "decline", "refer"].includes(memo.recommendation)) {
  throw new Error(`Unexpected recommendation: ${memo.recommendation}`);
}

if (memo.recommendation === "approve") {
  throw new Error(
    "Sample case with four red-flag types must not auto-approve",
  );
}

if (!memo.requiresHumanApproval) {
  throw new Error("Decision memo must require human approval");
}

if (conditions.items.length < 4) {
  throw new Error("Expected conditions derived from flags/gaps");
}

if (!conditions.items.every((i) => i.requiresHumanApproval)) {
  throw new Error("All conditions must require human approval");
}

const ltvCompare = comparative.items.find((i) =>
  /loan-to-value|ltv/i.test(i.metric),
);
if (!ltvCompare || ltvCompare.assessment !== "outside_range") {
  throw new Error("Expected LTV comparative assessment outside_range");
}

const missingCompare = comparative.items.find((i) =>
  /audited|guaranty/i.test(i.metric),
);
if (!missingCompare || missingCompare.assessment !== "insufficient_data") {
  throw new Error("Expected missing fields to be insufficient_data");
}

console.log(
  JSON.stringify(
    {
      ok: true,
      redFlagSeverity: redFlags.overallSeverity,
      score: redFlags.score,
      triggeredFlagIds: triggeredIds,
      recommendation: memo.recommendation,
      riskRating: memo.riskRating,
      conditionsCount: conditions.items.length,
      comparativeCount: comparative.items.length,
    },
    null,
    2,
  ),
);
