import type {
  ContractExtraction,
  RiskFlag,
  RiskScorecard,
  RiskSeverity,
} from "@/lib/contract/types";

const SEVERITY_WEIGHT: Record<RiskSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

function maxSeverity(flags: RiskFlag[]): RiskSeverity {
  const triggered = flags.filter((f) => f.triggered);
  if (triggered.length === 0) return "low";
  return triggered.reduce<RiskSeverity>((acc, flag) => {
    return SEVERITY_WEIGHT[flag.severity] > SEVERITY_WEIGHT[acc]
      ? flag.severity
      : acc;
  }, "low");
}

function parseNoticeDays(extraction: ContractExtraction): number | null {
  if (
    !extraction.noticePeriodDays.missing &&
    typeof extraction.noticePeriodDays.value === "number"
  ) {
    return extraction.noticePeriodDays.value;
  }

  const text = [
    extraction.noticePeriod.value,
    extraction.noticePeriod.evidence,
  ]
    .filter(Boolean)
    .join(" ");

  if (!text) return null;

  const dayMatch = text.match(/(\d+)\s*(?:calendar\s*)?days?/i);
  if (dayMatch) return Number(dayMatch[1]);

  const monthMatch = text.match(/(\d+)\s*months?/i);
  if (monthMatch) return Number(monthMatch[1]) * 30;

  return null;
}

function looksUncapped(extraction: ContractExtraction): boolean {
  if (extraction.liabilityCap.missing) return true;
  const blob = [
    extraction.liabilityCap.value,
    extraction.liabilityCap.evidence,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!blob) return true;
  if (/\buncapped\b|\bno\s+cap\b|\bunlimited\b/.test(blob)) return true;
  if (/\bcap(?:ped|s)?\b|\blimit(?:ation|ed)?\b|\bmaximum\b|\bnot\s+exceed\b/.test(blob)) {
    return false;
  }
  // Stated but unclear → treat as potential uncapped with lower severity via caller
  return !blob.trim();
}

function hasTfc(extraction: ContractExtraction): boolean | null {
  const field = extraction.terminationForConvenience;
  if (field.missing) return null;
  if (typeof field.value === "boolean") return field.value;

  const blob = [String(field.value ?? ""), field.evidence ?? ""]
    .join(" ")
    .toLowerCase();

  if (!blob.trim()) return null;
  if (
    /\bno\s+termination\s+for\s+convenience\b|\bwithout\s+termination\s+for\s+convenience\b|\bdoes\s+not\s+include\s+tfc\b/.test(
      blob,
    )
  ) {
    return false;
  }
  if (
    /\btermination\s+for\s+convenience\b|\bterminate\s+for\s+convenience\b|\bfor\s+any\s+reason\b|\bwithout\s+cause\b/.test(
      blob,
    )
  ) {
    return true;
  }

  const rights = [
    extraction.terminationRights.value,
    extraction.terminationRights.evidence,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/\btermination\s+for\s+convenience\b|\bfor\s+any\s+reason\b|\bwithout\s+cause\b/.test(rights)) {
    return true;
  }

  return null;
}

function hasPriceEscalator(extraction: ContractExtraction): boolean {
  if (extraction.priceEscalators.missing) return false;
  const blob = [
    extraction.priceEscalators.value,
    extraction.priceEscalators.evidence,
    extraction.pricing.value,
    extraction.pricing.evidence,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return /\bescalat|\bincrease|\buplift\b|\bcpi\b|\binflation\b|\brenewal\s+price|\bannual\s+increase|\b%\s*per\s*year/.test(
    blob,
  );
}

function hasWeakSlas(extraction: ContractExtraction): boolean {
  if (extraction.slas.missing) return true;
  const blob = [extraction.slas.value, extraction.slas.evidence]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!blob.trim()) return true;

  // Explicit absence / soft language counts as weak even if keywords appear.
  if (
    /\bno\s+specific\b|\bno\s+uptime\b|\bno\s+service\s+credit|\bnot\s+committed\b|\bcommercially\s+reasonable\s+efforts\s+only\b|\bbest\s+efforts\s+only\b|\bwithout\s+service\s+credit/.test(
      blob,
    )
  ) {
    return true;
  }

  const hasNumericTarget = /\b\d+(\.\d+)?%\b|\b\d+\s*(?:minutes?|hours?|days?)\b/.test(
    blob,
  );
  const hasCreditRemedy =
    /\bservice\s+credits?\b|\bautomatic\s+credit\b|\brefund\b|\bservice\s+level\s+credit\b/.test(
      blob,
    ) && !/\bno\s+.*(?:service\s+)?credits?\b|\bcredits?\s+are\s+not\b/.test(blob);

  // Weak if missing a measurable target or a credit/remedy commitment
  return !hasNumericTarget || !hasCreditRemedy;
}

/**
 * Deterministic risk scorecard from structured extraction only.
 * Never invents contract terms — flags cite evidence or explicit gaps.
 */
export function computeRiskScorecard(
  extraction: ContractExtraction,
): RiskScorecard {
  const assumptions: string[] = [];
  const noticeDays = parseNoticeDays(extraction);
  if (
    noticeDays !== null &&
    extraction.noticePeriodDays.missing &&
    extraction.noticePeriod.value
  ) {
    assumptions.push(
      `Notice period interpreted as approximately ${noticeDays} days from extracted notice language.`,
    );
  }

  const shortNoticeTriggered =
    noticeDays !== null ? noticeDays < 60 : false;
  if (extraction.noticePeriod.missing) {
    assumptions.push(
      "Notice period not found in source; short-notice flag not triggered (gap only).",
    );
  }

  const uncapped = looksUncapped(extraction);
  const tfc = hasTfc(extraction);
  if (tfc === null) {
    assumptions.push(
      "Termination for convenience not clearly stated; flagged as missing TFC until confirmed.",
    );
  }

  const escalators = hasPriceEscalator(extraction);
  const weakSlas = hasWeakSlas(extraction);

  const flags: RiskFlag[] = [
    {
      id: "short_notice",
      label: "Short notice window",
      severity: shortNoticeTriggered
        ? noticeDays !== null && noticeDays <= 30
          ? "critical"
          : "high"
        : "low",
      triggered: shortNoticeTriggered,
      rationale: shortNoticeTriggered
        ? `Extracted notice window is ${noticeDays} days (< 60).`
        : extraction.noticePeriod.missing
          ? "Notice period missing from source; cannot confirm a short window."
          : `Notice language does not indicate a window under 60 days${
              noticeDays !== null ? ` (≈ ${noticeDays} days)` : ""
            }.`,
      evidence: extraction.noticePeriod.evidence ?? extraction.noticePeriod.value,
      recommendation:
        "Negotiate ≥ 90 days non-renewal / termination notice where commercially feasible.",
    },
    {
      id: "uncapped_liability",
      label: "Uncapped or missing liability cap",
      severity: uncapped ? "critical" : "low",
      triggered: uncapped,
      rationale: uncapped
        ? extraction.liabilityCap.missing
          ? "No liability cap found in source text."
          : "Liability language appears uncapped / unlimited based on extracted evidence."
        : "A liability limitation appears in the extraction.",
      evidence: extraction.liabilityCap.evidence ?? extraction.liabilityCap.value,
      recommendation:
        "Seek a mutual cap (e.g. 12 months fees) with carve-outs narrowly defined.",
    },
    {
      id: "missing_tfc",
      label: "Missing termination for convenience",
      severity: tfc === true ? "low" : "high",
      triggered: tfc !== true,
      rationale:
        tfc === true
          ? "Termination for convenience appears present in extraction."
          : tfc === false
            ? "Source indicates no termination for convenience."
            : "TFC not found; treat as missing until human confirms.",
      evidence:
        extraction.terminationForConvenience.evidence ??
        extraction.terminationRights.evidence ??
        extraction.terminationRights.value,
      recommendation:
        "Add termination for convenience with a commercially reasonable notice period.",
    },
    {
      id: "price_escalators",
      label: "Unfavorable price escalators",
      severity: escalators ? "medium" : "low",
      triggered: escalators,
      rationale: escalators
        ? "Price increase / escalator language found in extraction."
        : extraction.priceEscalators.missing
          ? "No price escalator language extracted."
          : "Extracted pricing does not show automatic escalators.",
      evidence:
        extraction.priceEscalators.evidence ??
        extraction.priceEscalators.value ??
        extraction.pricing.evidence,
      recommendation:
        "Cap renewals (fixed % or CPI-capped) and require advance written notice of increases.",
    },
    {
      id: "weak_slas",
      label: "Weak or missing SLAs",
      severity: weakSlas ? "high" : "low",
      triggered: weakSlas,
      rationale: weakSlas
        ? extraction.slas.missing
          ? "No SLA language found in source."
          : "SLA text lacks measurable metrics and/or service-credit remedies."
        : "Measurable SLA metrics and remedies appear in extraction.",
      evidence: extraction.slas.evidence ?? extraction.slas.value,
      recommendation:
        "Define uptime/response targets with automatic service credits and escalation paths.",
    },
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
