import type {
  DataPoint,
  RedFlag,
  RedFlagReport,
  RiskSeverity,
  UnderwritingCaseData,
} from "@/lib/underwriting/types";

const SEVERITY_WEIGHT: Record<RiskSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

/** Concentration % at or above this (when both value + threshold absent) uses this default only as a flag heuristic label — comparison still needs a submitted value. */
export const CONCENTRATION_DEFAULT_THRESHOLD = 25;

function maxSeverity(flags: RedFlag[]): RiskSeverity {
  const triggered = flags.filter((f) => f.triggered);
  if (triggered.length === 0) return "low";
  return triggered.reduce<RiskSeverity>((acc, flag) => {
    return SEVERITY_WEIGHT[flag.severity] > SEVERITY_WEIGHT[acc]
      ? flag.severity
      : acc;
  }, "low");
}

function asNumber(value: string | number | null | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[,$%\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function summarizePoints(points: DataPoint[]): string | null {
  if (points.length === 0) return null;
  return points
    .map((p) => {
      const bits = [p.label || p.key];
      if (!p.missing && p.value !== null && p.value !== undefined) {
        bits.push(String(p.value) + (p.unit ? ` ${p.unit}` : ""));
      } else {
        bits.push("missing");
      }
      if (p.threshold !== null && p.threshold !== undefined) {
        bits.push(`threshold ${p.threshold}`);
      }
      if (p.evidence) bits.push(`“${p.evidence.slice(0, 100)}”`);
      return bits.join(" · ");
    })
    .join("; ");
}

function isConcentrationKey(key: string): boolean {
  return /concentration|top_customer|related_exposure|vendor_concentration|geo_concentration|location_concentration/i.test(
    key,
  );
}

function isFinancialMetricKey(key: string): boolean {
  return /dscr|ltv|leverage|debt_ebitda|loss_ratio|dti|credit_score|ebitda|revenue|cash_flow/i.test(
    key,
  );
}

/**
 * Deterministic red flags from structured case data only.
 * Never invents numbers — flags cite submitted values/thresholds or explicit absences.
 */
export function computeRedFlags(caseData: UnderwritingCaseData): RedFlagReport {
  const assumptions: string[] = [
    "Red flags cite submitted data points and stated thresholds only — market norms are never invented.",
    `Product type: ${caseData.productType}.`,
  ];

  const points = caseData.dataPoints;
  const missingPoints = points.filter((p) => p.missing || p.value === null);
  const presentPoints = points.filter((p) => !p.missing && p.value !== null);
  const gaps = caseData.gaps;

  // --- incomplete_data ---
  const unscored = caseData.scoringCriteria.filter((c) => c.score === null);
  const incompleteTriggered =
    missingPoints.length > 0 ||
    gaps.length > 0 ||
    unscored.length > 0 ||
    points.length === 0;

  let incompleteSeverity: RiskSeverity = "low";
  if (points.length === 0) incompleteSeverity = "critical";
  else if (missingPoints.length >= 3 || unscored.length >= 3)
    incompleteSeverity = "high";
  else if (incompleteTriggered) incompleteSeverity = "medium";

  const incompleteFlag: RedFlag = {
    id: "incomplete_data",
    label: "Incomplete data",
    severity: incompleteSeverity,
    triggered: incompleteTriggered,
    rationale: incompleteTriggered
      ? [
          points.length === 0
            ? "No data points submitted."
            : `${missingPoints.length} missing data point(s)`,
          unscored.length > 0
            ? `${unscored.length} unscored criterion(s)`
            : null,
          gaps.length > 0 ? `${gaps.length} stated gap(s)` : null,
        ]
          .filter(Boolean)
          .join("; ") + "."
      : "Required data points present and criteria scored from submission.",
    evidence: summarizePoints(missingPoints.slice(0, 6)) ??
      (gaps.length > 0 ? gaps.slice(0, 4).join("; ") : null),
    recommendation:
      "Request the missing fields before final decision; do not invent figures to fill gaps.",
  };

  // --- outlier_financials ---
  const financials = presentPoints.filter((p) => isFinancialMetricKey(p.key));
  const outliers: DataPoint[] = [];
  for (const p of financials) {
    const value = asNumber(p.value);
    const threshold = asNumber(p.threshold);
    if (value === null || threshold === null) {
      if (p.threshold === null || p.threshold === undefined) {
        assumptions.push(
          `${p.key}: no submitted threshold — outlier check skipped (not invented).`,
        );
      }
      continue;
    }
    // Outside threshold band: value worse than threshold depending on metric direction
    const lowerIsBetter = /ltv|leverage|debt|loss_ratio|dti|delinquen/i.test(
      p.key,
    );
    const higherIsBetter = /dscr|credit_score|ebitda|revenue|cash_flow/i.test(
      p.key,
    );
    let outside = false;
    if (lowerIsBetter) outside = value > threshold;
    else if (higherIsBetter) outside = value < threshold;
    else outside = Math.abs(value - threshold) / Math.max(Math.abs(threshold), 1) > 0.25;

    if (outside) outliers.push(p);
  }

  const outlierTriggered = outliers.length > 0;
  const outlierFlag: RedFlag = {
    id: "outlier_financials",
    label: "Outlier financials",
    severity: outlierTriggered
      ? outliers.length >= 2
        ? "critical"
        : "high"
      : "low",
    triggered: outlierTriggered,
    rationale: outlierTriggered
      ? `${outliers.length} financial metric(s) outside submitted threshold(s).`
      : financials.length === 0
        ? "No comparable financial metrics with both value and threshold in the submission."
        : "Submitted financials are within stated thresholds (or lack thresholds to compare).",
    evidence: summarizePoints(outliers),
    recommendation:
      "Investigate outlier metrics with the submitter; confirm figures and any compensating factors before approval.",
  };

  // --- concentration_risk ---
  const concentrationPoints = presentPoints.filter((p) =>
    isConcentrationKey(p.key),
  );
  const concentrationHits: DataPoint[] = [];
  for (const p of concentrationPoints) {
    const value = asNumber(p.value);
    if (value === null) continue;
    const threshold =
      asNumber(p.threshold) ?? CONCENTRATION_DEFAULT_THRESHOLD;
    if (p.threshold === null || p.threshold === undefined) {
      assumptions.push(
        `${p.key}: no submitted concentration threshold — compared to internal heuristic ${CONCENTRATION_DEFAULT_THRESHOLD}% for flagging only (not a market norm presented as fact).`,
      );
    }
    if (value >= threshold) concentrationHits.push(p);
  }

  const concentrationTriggered = concentrationHits.length > 0;
  const concentrationFlag: RedFlag = {
    id: "concentration_risk",
    label: "Concentration risk",
    severity: concentrationTriggered
      ? concentrationHits.some((p) => (asNumber(p.value) ?? 0) >= 40)
        ? "critical"
        : "high"
      : "low",
    triggered: concentrationTriggered,
    rationale: concentrationTriggered
      ? `${concentrationHits.length} concentration metric(s) at or above threshold.`
      : concentrationPoints.length === 0
        ? "No concentration metrics in the submission."
        : "Submitted concentration metrics are below threshold.",
    evidence: summarizePoints(concentrationHits),
    recommendation:
      "Document concentration mitigants or reduce exposure; escalate if policy requires referral.",
  };

  // --- policy_exception ---
  const exceptionPoints = points.filter((p) => p.policyException);
  const policyTriggered = exceptionPoints.length > 0;
  const policyFlag: RedFlag = {
    id: "policy_exception",
    label: "Policy exception",
    severity: policyTriggered ? "high" : "low",
    triggered: policyTriggered,
    rationale: policyTriggered
      ? `${exceptionPoints.length} data point(s) explicitly marked as policy exceptions in the submission.`
      : "No explicit policy exceptions marked on submitted data points.",
    evidence: summarizePoints(exceptionPoints),
    recommendation:
      "Route policy exceptions through human Approve / Modify / Reject with documented rationale — do not auto-approve.",
  };

  const flags = [
    incompleteFlag,
    outlierFlag,
    concentrationFlag,
    policyFlag,
  ];
  const triggered = flags.filter((f) => f.triggered);
  const score = Math.min(
    100,
    triggered.reduce((sum, f) => sum + SEVERITY_WEIGHT[f.severity] * 12, 0),
  );

  return {
    overallSeverity: maxSeverity(flags),
    score,
    flags,
    assumptions,
    computedAt: new Date().toISOString(),
  };
}
