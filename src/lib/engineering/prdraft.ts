import type {
  ArchitectureNotes,
  FixPlan,
  IssueBrief,
  PrDraft,
} from "@/lib/engineering/types";
import { STACK_FOCUS_LABELS } from "@/lib/engineering/stack";

/**
 * Deterministic PR description draft from brief + architecture + fix plan.
 * Never invents commits, file diffs, or undocumented framework claims.
 */
export function generatePrDraft(
  brief: IssueBrief,
  architecture: ArchitectureNotes,
  fixPlan: FixPlan,
  title: string,
): PrDraft {
  const changes = fixPlan.steps
    .filter((s) => s.filesLikelyTouched.length > 0 || s.risk !== "low")
    .map((s) => `${s.order}. ${s.action}`)
    .slice(0, 8);

  if (changes.length === 0) {
    changes.push(
      "No code-touching steps derived yet — draft stays planning-only until intake names files/symptoms.",
    );
  }

  const groundedIn = [
    `stack=${STACK_FOCUS_LABELS[brief.stackFocus]}`,
    brief.summary ? `summary=${brief.summary}` : "summary=(not stated)",
    `files=${brief.relevantFiles.join(", ") || "(none named)"}`,
    `architecture=${architecture.title}`,
    `fixPlanSteps=${fixPlan.steps.length}`,
  ];

  const risks = [
    ...architecture.risks.slice(0, 4),
    ...fixPlan.steps
      .filter((s) => s.risk === "high" || s.requiresHumanApproval)
      .map((s) => `High-stakes step: ${s.action}`),
  ];

  if (risks.length === 0) {
    risks.push("No elevated risks derived from the current brief/plan.");
  }

  return {
    title: title.trim() || `fix: ${brief.summary ?? STACK_FOCUS_LABELS[brief.stackFocus]}`,
    summary:
      brief.summary ??
      `Engineering fix plan for ${STACK_FOCUS_LABELS[brief.stackFocus]} based only on provided intake.`,
    changes,
    testPlan: fixPlan.verification,
    risks,
    groundedIn,
    requiresHumanApproval: true,
    assumptions: [
      "PR draft cites only provided intake, architecture notes, and fix plan steps.",
      "Does not invent framework behavior, diffs, or CI results.",
      ...fixPlan.assumptions.slice(0, 3),
    ],
    generatedAt: new Date().toISOString(),
  };
}
