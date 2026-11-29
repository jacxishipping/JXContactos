import type {
  ComparativeAnalysis,
  ComparativeItem,
  UnderwritingCaseData,
} from "@/lib/underwriting/types";

function asNumber(value: string | number | null | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[,$%\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Comparative analysis using only submitted values vs submitted thresholds
 * (or other submitted data points). Never invents peer/market numbers.
 */
export function buildComparativeAnalysis(
  caseData: UnderwritingCaseData,
  caseTitle: string,
): ComparativeAnalysis {
  const assumptions: string[] = [
    "Comparisons use submitted values and stated thresholds only — no invented peer or market benchmarks.",
    "Where a threshold is absent, assessment is insufficient_data.",
  ];

  const items: ComparativeItem[] = [];

  for (const p of caseData.dataPoints) {
    if (p.missing || p.value === null) {
      items.push({
        metric: p.label || p.key,
        submittedValue: "missing — not invented",
        comparisonBasis:
          p.threshold !== null && p.threshold !== undefined
            ? `Submitted threshold: ${p.threshold}`
            : "No submitted threshold",
        assessment: "insufficient_data",
        note: `Data point ${p.key} is missing in the submission.`,
      });
      continue;
    }

    const submittedValue =
      String(p.value) + (p.unit ? ` ${p.unit}` : "");

    if (p.threshold === null || p.threshold === undefined) {
      items.push({
        metric: p.label || p.key,
        submittedValue,
        comparisonBasis: "No submitted threshold — comparison withheld",
        assessment: "insufficient_data",
        note: "Cannot compare without a stated threshold; market norms not invented.",
      });
      continue;
    }

    const valueNum = asNumber(p.value);
    const thresholdNum = asNumber(p.threshold);
    let assessment: ComparativeItem["assessment"] = "insufficient_data";
    let note: string;

    if (valueNum !== null && thresholdNum !== null) {
      const lowerIsBetter = /ltv|leverage|debt|loss_ratio|dti|concentration|delinquen/i.test(
        p.key,
      );
      const within = lowerIsBetter
        ? valueNum <= thresholdNum
        : valueNum >= thresholdNum;
      // For neutral keys use absolute band
      const neutral = !lowerIsBetter && !/dscr|credit_score|ebitda|revenue|cash_flow/i.test(p.key);
      if (neutral) {
        const band =
          Math.abs(valueNum - thresholdNum) /
            Math.max(Math.abs(thresholdNum), 1) <=
          0.25;
        assessment = band ? "within_range" : "outside_range";
      } else {
        assessment = within ? "within_range" : "outside_range";
      }
      note = `${p.key}: submitted ${valueNum} vs threshold ${thresholdNum} → ${assessment}.`;
    } else {
      // Textual comparison only
      assessment =
        String(p.value).toLowerCase() === String(p.threshold).toLowerCase()
          ? "within_range"
          : "outside_range";
      note = `Textual compare of submitted value to stated threshold for ${p.key}.`;
    }

    items.push({
      metric: p.label || p.key,
      submittedValue,
      comparisonBasis: `Submitted threshold: ${p.threshold}${p.unit ? ` ${p.unit}` : ""}`,
      assessment,
      note,
    });
  }

  // Cross-point comparisons when both amounts exist (e.g. requested vs collateral)
  const byKey = new Map(
    caseData.dataPoints
      .filter((p) => !p.missing && p.value !== null)
      .map((p) => [p.key, p]),
  );
  const requested = caseData.requestedAmount;
  const collateral = byKey.get("equipment_value") ?? byKey.get("invoice_amount");
  if (requested !== null && collateral) {
    const collVal = asNumber(collateral.value);
    if (collVal !== null) {
      items.push({
        metric: "Requested amount vs collateral value",
        submittedValue: String(requested),
        comparisonBasis: `Submitted ${collateral.key}: ${collateral.value}`,
        assessment: requested <= collVal ? "within_range" : "outside_range",
        note: `Both figures from submission — requested ${requested} vs ${collateral.key} ${collVal}.`,
      });
    }
  }

  if (items.length === 0) {
    assumptions.push(
      "No data points available for comparative analysis.",
    );
  }

  return {
    title: `Comparative analysis — ${caseTitle}`,
    items,
    assumptions,
    generatedAt: new Date().toISOString(),
  };
}
