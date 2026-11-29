import type {
  ComplianceMapping,
  ControlEvidenceMapping,
  EvidenceItem,
  GapFlag,
  GapReport,
  GapSeverity,
} from "@/lib/compliance/types";

/** Evidence older than this many days is flagged stale. */
export const STALE_EVIDENCE_DAYS = 90;

const SEVERITY_WEIGHT: Record<GapSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

const OPERATING_KINDS = new Set([
  "log",
  "screenshot",
  "config",
  "population",
  "interview",
]);

function maxSeverity(flags: GapFlag[]): GapSeverity {
  const triggered = flags.filter((f) => f.triggered);
  if (triggered.length === 0) return "low";
  return triggered.reduce<GapSeverity>((acc, flag) => {
    return SEVERITY_WEIGHT[flag.severity] > SEVERITY_WEIGHT[acc]
      ? flag.severity
      : acc;
  }, "low");
}

function parseIsoDate(value: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

export function evidenceAgeDays(
  collectedAt: string | null,
  asOf: Date = new Date(),
): number | null {
  const collected = parseIsoDate(collectedAt);
  if (!collected) return null;
  const ms = asOf.getTime() - collected.getTime();
  return Math.floor(ms / (24 * 60 * 60 * 1000));
}

export function isStaleEvidence(
  item: EvidenceItem,
  asOf: Date = new Date(),
): boolean {
  const age = evidenceAgeDays(item.collectedAt, asOf);
  if (age === null) return false;
  return age > STALE_EVIDENCE_DAYS;
}

function summarizeEvidence(items: EvidenceItem[]): string | null {
  if (items.length === 0) return null;
  return items
    .map((item) => {
      const bits = [item.title, item.kind];
      if (item.collectedAt) bits.push(`collected ${item.collectedAt}`);
      if (item.sourceNote) bits.push(`“${item.sourceNote.slice(0, 120)}”`);
      return bits.join(" · ");
    })
    .join("; ");
}

function evaluateControl(
  mapping: ControlEvidenceMapping,
  asOf: Date,
  assumptions: string[],
): GapFlag[] {
  const evidence = mapping.evidence;
  const evidenceSummary = summarizeEvidence(evidence);

  // --- stale evidence ---
  const dated = evidence.filter((e) => e.collectedAt);
  const staleItems = dated.filter((e) => isStaleEvidence(e, asOf));
  const unknownDate = evidence.filter((e) => !e.collectedAt);
  if (unknownDate.length > 0) {
    assumptions.push(
      `${mapping.controlId}: ${unknownDate.length} evidence item(s) lack collectedAt — freshness cannot be confirmed (not invented).`,
    );
  }
  const staleTriggered = staleItems.length > 0;
  const oldestAge =
    staleItems.length > 0
      ? Math.max(
          ...staleItems.map((e) => evidenceAgeDays(e.collectedAt, asOf) ?? 0),
        )
      : null;

  const staleFlag: GapFlag = {
    id: "stale_evidence",
    controlId: mapping.controlId,
    label: "Stale evidence (>90 days)",
    severity: staleTriggered
      ? oldestAge !== null && oldestAge > 180
        ? "critical"
        : "high"
      : "low",
    triggered: staleTriggered,
    rationale: staleTriggered
      ? `${staleItems.length} evidence item(s) older than ${STALE_EVIDENCE_DAYS} days (oldest ≈ ${oldestAge}d).`
      : evidence.length === 0
        ? "No evidence mapped; stale check not applicable (gap via other flags / unmapped)."
        : dated.length === 0
          ? "No dated evidence to evaluate freshness."
          : `All dated evidence is within ${STALE_EVIDENCE_DAYS} days.`,
    evidence: evidenceSummary,
    recommendation:
      "Refresh evidence with a collection date within the last 90 days and re-map to the control.",
  };

  // --- policy-only ---
  const hasOperatingKind = evidence.some((e) => OPERATING_KINDS.has(e.kind));
  const onlyPolicyLike =
    evidence.length > 0 &&
    evidence.every((e) => e.kind === "policy" || e.kind === "procedure");
  const policyOnlyTriggered = evidence.length > 0 && onlyPolicyLike && !hasOperatingKind;

  const policyFlag: GapFlag = {
    id: "policy_only",
    controlId: mapping.controlId,
    label: "Policy-only control",
    severity: policyOnlyTriggered ? "high" : "low",
    triggered: policyOnlyTriggered,
    rationale: policyOnlyTriggered
      ? "Mapped evidence is limited to policy/procedure — no operating evidence (logs, configs, screenshots, populations, interviews)."
      : evidence.length === 0
        ? "No evidence mapped."
        : "Operating or non-policy evidence is present.",
    evidence: evidenceSummary,
    recommendation:
      "Attach operating evidence (e.g. access logs, config exports, population samples) demonstrating the control in practice.",
  };

  // --- incomplete population ---
  const incompletePop = evidence.filter((e) => e.populationComplete === false);
  const populationUnknown = evidence.filter(
    (e) => e.kind === "population" && e.populationComplete === null,
  );
  if (populationUnknown.length > 0) {
    assumptions.push(
      `${mapping.controlId}: population evidence without populationComplete — treated as incomplete until confirmed.`,
    );
  }
  const incompleteTriggered =
    incompletePop.length > 0 || populationUnknown.length > 0;

  const populationFlag: GapFlag = {
    id: "incomplete_population",
    controlId: mapping.controlId,
    label: "Incomplete population",
    severity: incompleteTriggered ? "high" : "low",
    triggered: incompleteTriggered,
    rationale: incompleteTriggered
      ? incompletePop.length > 0
        ? `${incompletePop.length} evidence item(s) mark populationComplete=false.`
        : "Population evidence lacks populationComplete confirmation."
      : "No incomplete population markers on mapped evidence.",
    evidence: evidenceSummary,
    recommendation:
      "Complete the full population (or document a justified sample) and set populationComplete with supporting detail.",
  };

  // --- missing operating effectiveness ---
  const tested = evidence.filter((e) => e.operatingEffectiveness === "tested");
  const failed = evidence.filter((e) => e.operatingEffectiveness === "failed");
  const missingOeTriggered =
    evidence.length === 0 || (tested.length === 0 && failed.length === 0);

  let oeSeverity: GapSeverity = "low";
  if (failed.length > 0) oeSeverity = "critical";
  else if (missingOeTriggered) oeSeverity = evidence.length === 0 ? "high" : "high";

  const oeFlag: GapFlag = {
    id: "missing_operating_effectiveness",
    controlId: mapping.controlId,
    label: "Missing operating effectiveness",
    severity: oeSeverity,
    triggered: missingOeTriggered || failed.length > 0,
    rationale:
      failed.length > 0
        ? `${failed.length} evidence item(s) report operatingEffectiveness=failed.`
        : evidence.length === 0
          ? "No evidence mapped — operating effectiveness not demonstrated."
          : tested.length === 0
            ? "No evidence marked operatingEffectiveness=tested."
            : "At least one evidence item shows tested operating effectiveness.",
    evidence: evidenceSummary,
    recommendation:
      "Perform (or document) operating effectiveness testing and attach results — do not assert OE without evidence.",
  };

  return [staleFlag, policyFlag, populationFlag, oeFlag];
}

/**
 * Deterministic gap analysis from mapped evidence only.
 * Never invents evidence — flags cite mapped items or explicit absences.
 */
export function computeGapReport(
  mapping: ComplianceMapping,
  asOf: Date = new Date(),
): GapReport {
  const assumptions: string[] = [
    `Freshness threshold: evidence older than ${STALE_EVIDENCE_DAYS} days is stale.`,
    `Evaluated as of ${asOf.toISOString().slice(0, 10)}.`,
  ];

  const flags: GapFlag[] = [];
  for (const control of mapping.controls) {
    flags.push(...evaluateControl(control, asOf, assumptions));
  }

  if (mapping.controls.length === 0) {
    assumptions.push(
      "No controls mapped yet — gap report is empty until evidence is mapped.",
    );
  }

  const triggered = flags.filter((f) => f.triggered);
  const score = Math.min(
    100,
    triggered.reduce((sum, f) => sum + SEVERITY_WEIGHT[f.severity] * 8, 0),
  );

  return {
    overallSeverity: maxSeverity(flags),
    score,
    flags,
    assumptions,
    computedAt: new Date().toISOString(),
  };
}
