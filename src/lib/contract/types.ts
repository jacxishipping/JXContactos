export type Confidence = "low" | "medium" | "high";

export type ExtractedField<T = string> = {
  value: T | null;
  /** Verbatim or near-verbatim support from the source text; null if not found. */
  evidence: string | null;
  confidence: Confidence | null;
  /** True when the field was not found in the source (never invent a value). */
  missing: boolean;
  assumption?: string | null;
};

export type ContractExtraction = {
  parties: ExtractedField;
  term: ExtractedField;
  /** ISO date or null when not stated. */
  effectiveDate: ExtractedField;
  /** ISO date or null when not stated / evergreen. */
  endDate: ExtractedField;
  autoRenewal: ExtractedField<boolean | string>;
  noticePeriod: ExtractedField;
  /** Notice window in days when explicitly stated or clearly derivable. */
  noticePeriodDays: ExtractedField<number>;
  pricing: ExtractedField;
  priceEscalators: ExtractedField;
  liabilityCap: ExtractedField;
  indemnification: ExtractedField;
  slas: ExtractedField;
  terminationRights: ExtractedField;
  terminationForConvenience: ExtractedField<boolean | string>;
  dataTerms: ExtractedField;
  overallConfidence: Confidence;
  gaps: string[];
  notes: string[];
};

export type RiskFlagId =
  | "short_notice"
  | "uncapped_liability"
  | "missing_tfc"
  | "price_escalators"
  | "weak_slas";

export type RiskSeverity = "low" | "medium" | "high" | "critical";

export type RiskFlag = {
  id: RiskFlagId;
  label: string;
  severity: RiskSeverity;
  triggered: boolean;
  rationale: string;
  evidence: string | null;
  recommendation: string;
};

export type RiskScorecard = {
  overallSeverity: RiskSeverity;
  score: number;
  flags: RiskFlag[];
  assumptions: string[];
  computedAt: string;
};

export type RenewalEvent = {
  id: string;
  label: string;
  date: string | null;
  kind: "notice_deadline" | "renewal" | "term_end" | "unknown";
  daysUntil: number | null;
  sourceFields: string[];
  notes: string;
  confidence: Confidence | null;
};

export type RenewalCalendar = {
  events: RenewalEvent[];
  assumptions: string[];
  computedAt: string;
};

export type NegotiationBrief = {
  title: string;
  executiveSummary: string;
  groundedFindings: Array<{
    topic: string;
    finding: string;
    evidence: string | null;
    confidence: Confidence | null;
  }>;
  recommendedPositions: Array<{
    topic: string;
    position: string;
    groundedIn: string;
    requiresHumanApproval: boolean;
  }>;
  openGaps: string[];
  assumptions: string[];
  confidence: Confidence;
  generatedAt: string;
};

export type ContractRecord = {
  id: string;
  userId: string;
  title: string;
  sourceText: string;
  sourceKind: "paste" | "upload";
  fileName: string | null;
  extraction: ContractExtraction | null;
  riskScorecard: RiskScorecard | null;
  renewalCalendar: RenewalCalendar | null;
  negotiationBrief: NegotiationBrief | null;
  status: "ingested" | "extracted" | "scored" | "briefed";
  createdAt: Date;
  updatedAt: Date;
};
