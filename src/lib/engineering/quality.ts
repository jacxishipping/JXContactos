import type {
  EngQualityFlag,
  EngQualityReport,
  FixPlan,
  IssueBrief,
  RiskSeverity,
} from "@/lib/engineering/types";

const SEVERITY_SCORE: Record<RiskSeverity, number> = {
  low: 10,
  medium: 25,
  high: 40,
  critical: 55,
};

function maxSeverity(flags: EngQualityFlag[]): RiskSeverity {
  const order: RiskSeverity[] = ["low", "medium", "high", "critical"];
  let best: RiskSeverity = "low";
  for (const flag of flags) {
    if (!flag.triggered) continue;
    if (order.indexOf(flag.severity) > order.indexOf(best)) {
      best = flag.severity;
    }
  }
  return best;
}

/**
 * Deterministic quality / risk flags from grounded brief + optional fix plan.
 * Never invents missing repro or framework behavior.
 */
export function computeQualityReport(
  brief: IssueBrief,
  fixPlan: FixPlan | null = null,
): EngQualityReport {
  const flags: EngQualityFlag[] = [];

  const missingRepro = brief.reproductionSteps.length === 0;
  flags.push({
    id: "missing_repro",
    label: "Missing reproduction steps",
    severity: "high",
    triggered: missingRepro,
    rationale: missingRepro
      ? "Intake does not include reproduction steps — debugging confidence is limited."
      : "Reproduction steps are present in the intake.",
    evidence: missingRepro
      ? null
      : brief.reproductionSteps.slice(0, 2).join(" → "),
    recommendation: missingRepro
      ? "Ask the user for concrete repro steps before proposing high-stakes changes."
      : "Keep repro steps attached to the fix plan and PR test plan.",
  });

  const missingEnv = brief.environment.filter((e) => e.missing || e.value === null);
  const gapMentionsAssumption = brief.gaps.some((g) =>
    /assum|unknown|undocumented|not stated|unclear/i.test(g),
  );
  const undocumented =
    missingEnv.length > 0 ||
    gapMentionsAssumption ||
    brief.overallConfidence === "low";
  flags.push({
    id: "undocumented_assumption",
    label: "Undocumented assumptions / gaps",
    severity: undocumented ? "medium" : "low",
    triggered: undocumented,
    rationale: undocumented
      ? "Gaps or missing environment facts require labeled assumptions — do not invent framework behavior."
      : "Environment and gaps look adequately stated for planning.",
    evidence:
      brief.gaps.slice(0, 3).join("; ") ||
      (missingEnv.length
        ? `Missing env: ${missingEnv.map((e) => e.key).join(", ")}`
        : null),
    recommendation:
      "List assumptions explicitly; request missing facts before speculative APIs.",
  });

  const speculativeLanguage = [
    ...brief.notes,
    ...brief.gaps,
    brief.summary ?? "",
  ].some((text) =>
    /maybe|probably|assume|likely uses|undocumented|guess/i.test(text),
  );
  flags.push({
    id: "speculative_api",
    label: "Speculative / undocumented API risk",
    severity: speculativeLanguage ? "high" : "low",
    triggered: speculativeLanguage,
    rationale: speculativeLanguage
      ? "Intake language suggests speculative or undocumented behavior — do not invent APIs."
      : "No speculative API language detected in the structured brief.",
    evidence: speculativeLanguage
      ? "Speculative wording present in summary/notes/gaps"
      : null,
    recommendation:
      "Cite only provided context or ask for docs/code before asserting framework behavior.",
  });

  const highStakesSteps =
    fixPlan?.steps.filter(
      (s) => s.risk === "high" || s.requiresHumanApproval,
    ).length ?? 0;
  const highStakes =
    highStakesSteps > 0 ||
    /deploy|production|migration|delete|breaking/i.test(
      [brief.summary, ...brief.constraints, ...brief.symptoms].join(" "),
    );
  flags.push({
    id: "high_stakes_change",
    label: "High-stakes change",
    severity: highStakes ? "critical" : "low",
    triggered: highStakes,
    rationale: highStakes
      ? "Change touches deploy, production, migration, or high-risk fix steps — human Approve / Modify / Reject required."
      : "No high-stakes deploy/migration signals detected from the brief/plan.",
    evidence: highStakes
      ? fixPlan
        ? `${highStakesSteps} high-risk/approval steps in fix plan`
        : "High-stakes keywords in intake"
      : null,
    recommendation:
      "Route merge/deploy/schema changes through proposeAction for human approval.",
  });

  const triggered = flags.filter((f) => f.triggered);
  const score = Math.min(
    100,
    triggered.reduce((sum, f) => sum + SEVERITY_SCORE[f.severity], 0),
  );

  const assumptions = [
    "Flags are computed only from structured brief and optional fix plan — never invented logs or APIs.",
    ...(brief.gaps.length
      ? [`Brief gaps: ${brief.gaps.slice(0, 5).join("; ")}`]
      : []),
  ];

  return {
    overallSeverity: maxSeverity(flags),
    score,
    flags,
    assumptions,
    computedAt: new Date().toISOString(),
  };
}
