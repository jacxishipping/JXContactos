import type {
  ArchitectureNotes,
  IssueBrief,
} from "@/lib/engineering/types";
import { STACK_FOCUS_LABELS } from "@/lib/engineering/stack";

/**
 * Deterministic architecture notes from a grounded issue brief.
 * Never invents components or undocumented framework behavior.
 */
export function buildArchitectureNotes(
  brief: IssueBrief,
  title: string,
): ArchitectureNotes {
  const components = brief.relevantFiles.map((path, index) => ({
    id: `file-${index + 1}`,
    name: path,
    role: "Referenced in intake — role otherwise unspecified",
    groundedIn: `relevantFiles[${index}]`,
  }));

  if (components.length === 0 && brief.stackFocus !== "general") {
    components.push({
      id: "stack-focus",
      name: STACK_FOCUS_LABELS[brief.stackFocus],
      role: "Declared stack focus only — no internal components named in intake",
      groundedIn: "stackFocus",
    });
  }

  const dataFlow: string[] = [];
  if (brief.symptoms.length > 0) {
    dataFlow.push(
      `Observed symptoms: ${brief.symptoms.slice(0, 3).join("; ")}`,
    );
  }
  if (brief.expectedBehavior || brief.actualBehavior) {
    dataFlow.push(
      `Expected vs actual: ${brief.expectedBehavior ?? "(not stated)"} → ${brief.actualBehavior ?? "(not stated)"}`,
    );
  }
  if (dataFlow.length === 0) {
    dataFlow.push(
      "No symptom / expected-actual flow stated in intake — left unspecified.",
    );
  }

  const risks: string[] = [];
  if (brief.reproductionSteps.length === 0) {
    risks.push("Cannot validate fix without reproduction steps.");
  }
  if (brief.overallConfidence === "low") {
    risks.push("Low confidence brief — architecture may be incomplete.");
  }
  for (const gap of brief.gaps.slice(0, 5)) {
    risks.push(`Gap: ${gap}`);
  }

  const undocumentedAreas = [
    ...brief.gaps,
    ...brief.environment
      .filter((e) => e.missing || e.value === null)
      .map((e) => `Missing environment fact: ${e.key}`),
  ];

  if (undocumentedAreas.length === 0) {
    undocumentedAreas.push(
      "No explicit undocumented areas beyond what is stated in the brief.",
    );
  }

  const assumptions = [
    "Architecture notes cite only paths, symptoms, and environment facts present in the brief.",
    "Undocumented Next.js / Vercel / React / AI SDK behavior is never invented.",
    ...brief.notes.slice(0, 5),
  ];

  return {
    title: `Architecture notes — ${title}`,
    overview:
      brief.summary ??
      `Engineering brief for ${STACK_FOCUS_LABELS[brief.stackFocus]} with ${brief.symptoms.length} symptom(s) and ${brief.relevantFiles.length} named file(s).`,
    components,
    dataFlow,
    risks:
      risks.length > 0
        ? risks
        : ["No architecture risks derived from the current brief."],
    assumptions,
    undocumentedAreas,
    generatedAt: new Date().toISOString(),
  };
}
