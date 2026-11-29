import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computeRiskScorecard } from "../src/lib/contract/risk";
import { buildRenewalCalendar } from "../src/lib/contract/renewal";
import { generateNegotiationBrief } from "../src/lib/contract/brief";
import type { ContractExtraction } from "../src/lib/contract/types";

const extraction = JSON.parse(
  readFileSync(join(process.cwd(), "fixtures/sample-extraction.json"), "utf8"),
) as ContractExtraction;

const scorecard = computeRiskScorecard(extraction);
const calendar = buildRenewalCalendar(
  extraction,
  new Date("2026-06-01T00:00:00.000Z"),
);
const brief = generateNegotiationBrief(extraction, scorecard, "Sample MSA");

const triggered = scorecard.flags.filter((f) => f.triggered).map((f) => f.id);
const expected = [
  "short_notice",
  "uncapped_liability",
  "missing_tfc",
  "price_escalators",
  "weak_slas",
];

for (const id of expected) {
  if (!triggered.includes(id)) {
    throw new Error(`Expected flag ${id} to trigger, got: ${triggered.join(",")}`);
  }
}

const notice = calendar.events.find((e) => e.id === "notice-deadline");
if (!notice?.date || notice.date !== "2026-12-15") {
  throw new Error(`Unexpected notice deadline: ${notice?.date}`);
}

if (brief.recommendedPositions.length < 5) {
  throw new Error("Brief should include positions for triggered flags");
}

if (brief.groundedFindings.some((f) => /invent/i.test(f.finding) && f.evidence)) {
  throw new Error("Brief should not invent evidenced findings");
}

console.log(
  JSON.stringify(
    {
      ok: true,
      riskSeverity: scorecard.overallSeverity,
      score: scorecard.score,
      triggered,
      noticeDeadline: notice.date,
      briefPositions: brief.recommendedPositions.length,
    },
    null,
    2,
  ),
);
