import type {
  ArchitectureNotes,
  EngQualityReport,
  FixPlan,
  FixPlanStep,
  IssueBrief,
} from "@/lib/engineering/types";
import { STACK_FOCUS_LABELS } from "@/lib/engineering/stack";

/**
 * Deterministic step-by-step fix plan from brief + architecture + quality flags.
 * Steps stay grounded; high-stakes steps require human approval.
 */
export function generateFixPlan(
  brief: IssueBrief,
  architecture: ArchitectureNotes,
  quality: EngQualityReport,
  title: string,
): FixPlan {
  const steps: FixPlanStep[] = [];
  let order = 1;

  steps.push({
    id: `step-${order}`,
    order,
    action: "Confirm intake facts and gaps with the requester",
    rationale:
      "Accuracy before speed — do not invent missing repro, versions, or APIs.",
    groundedIn: `gaps=${brief.gaps.length}; confidence=${brief.overallConfidence}`,
    filesLikelyTouched: [],
    requiresHumanApproval: false,
    risk: "low",
  });
  order += 1;

  if (brief.reproductionSteps.length === 0) {
    steps.push({
      id: `step-${order}`,
      order,
      action: "Obtain reproduction steps before changing code",
      rationale: "missing_repro flag — fixes without repro are unverifiable.",
      groundedIn: "quality.missing_repro",
      filesLikelyTouched: [],
      requiresHumanApproval: false,
      risk: "medium",
    });
    order += 1;
  } else {
    steps.push({
      id: `step-${order}`,
      order,
      action: "Reproduce using the stated steps and capture observed output",
      rationale: "Ground the fix in the provided reproduction path.",
      groundedIn: brief.reproductionSteps.slice(0, 2).join(" → "),
      filesLikelyTouched: brief.relevantFiles.slice(0, 3),
      requiresHumanApproval: false,
      risk: "low",
    });
    order += 1;
  }

  if (brief.relevantFiles.length > 0) {
    steps.push({
      id: `step-${order}`,
      order,
      action: `Inspect named files: ${brief.relevantFiles.slice(0, 5).join(", ")}`,
      rationale: "Only files named in the intake are in scope for inspection.",
      groundedIn: "issueBrief.relevantFiles",
      filesLikelyTouched: brief.relevantFiles.slice(0, 5),
      requiresHumanApproval: false,
      risk: "low",
    });
    order += 1;
  }

  const highStakes = quality.flags.some(
    (f) => f.id === "high_stakes_change" && f.triggered,
  );
  const speculative = quality.flags.some(
    (f) => f.id === "speculative_api" && f.triggered,
  );

  steps.push({
    id: `step-${order}`,
    order,
    action: speculative
      ? "Request docs or code citations before asserting framework behavior"
      : `Propose a minimal ${STACK_FOCUS_LABELS[brief.stackFocus]} fix grounded in stated symptoms`,
    rationale: speculative
      ? "speculative_api flag — never invent undocumented APIs."
      : architecture.overview,
    groundedIn: speculative
      ? "quality.speculative_api"
      : `architecture: ${architecture.components.map((c) => c.name).join(", ") || "stack focus only"}`,
    filesLikelyTouched: brief.relevantFiles.slice(0, 5),
    requiresHumanApproval: highStakes || speculative,
    risk: highStakes || speculative ? "high" : "medium",
  });
  order += 1;

  steps.push({
    id: `step-${order}`,
    order,
    action: "Add or run verification from the stated expected behavior",
    rationale:
      brief.expectedBehavior ??
      "Expected behavior not stated — verification must be requested, not invented.",
    groundedIn: brief.expectedBehavior
      ? "issueBrief.expectedBehavior"
      : "issueBrief.gaps",
    filesLikelyTouched: [],
    requiresHumanApproval: false,
    risk: "low",
  });
  order += 1;

  if (highStakes) {
    steps.push({
      id: `step-${order}`,
      order,
      action:
        "Route merge / deploy / migration through human Approve / Modify / Reject",
      rationale: "high_stakes_change flag — irreversible steps need a human gate.",
      groundedIn: "quality.high_stakes_change",
      filesLikelyTouched: [],
      requiresHumanApproval: true,
      risk: "high",
    });
  }

  const verification: string[] = [];
  if (brief.reproductionSteps.length > 0) {
    verification.push(
      `Re-run: ${brief.reproductionSteps.join(" → ")}`,
    );
  } else {
    verification.push(
      "Request reproduction steps before claiming the fix is verified.",
    );
  }
  if (brief.expectedBehavior) {
    verification.push(`Expect: ${brief.expectedBehavior}`);
  }
  if (brief.actualBehavior) {
    verification.push(
      `Confirm actual no longer matches: ${brief.actualBehavior}`,
    );
  }

  return {
    title: `Fix plan — ${title}`,
    steps,
    verification,
    rollback: highStakes
      ? "Revert the change set and redeploy the prior revision if the high-stakes step was applied."
      : null,
    assumptions: [
      "Plan steps are derived only from the brief, architecture notes, and quality flags.",
      "No undocumented Next.js / Vercel / React / AI SDK behavior is asserted.",
      ...brief.gaps.slice(0, 3).map((g) => `Gap carried forward: ${g}`),
    ],
    generatedAt: new Date().toISOString(),
  };
}
