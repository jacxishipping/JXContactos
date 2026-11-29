export type Confidence = "low" | "medium" | "high";

export type ProductType =
  | "finance"
  | "insurance"
  | "credit"
  | "equipment_finance";

export type DataPoint = {
  id: string;
  /** Stable criterion / metric key (e.g. revenue, dscr, ltv). */
  key: string;
  label: string;
  /** Numeric or textual value from submitted materials only. */
  value: string | number | null;
  unit: string | null;
  /** True when the source does not provide this point — never invent. */
  missing: boolean;
  /** Verbatim or near-verbatim support; null if none. */
  evidence: string | null;
  confidence: Confidence | null;
  /** Optional policy / guideline threshold stated in the source. */
  threshold: string | number | null;
  /** True when the submission explicitly notes a policy exception. */
  policyException: boolean;
};

export type ScoringCriterion = {
  id: string;
  label: string;
  weight: number;
  /** Null when insufficient submitted data — never invent a score. */
  score: number | null;
  maxScore: number;
  rationale: string;
  /** Data-point keys used; empty when unscored. */
  groundedIn: string[];
};

export type UnderwritingCaseData = {
  productType: ProductType;
  applicantName: string | null;
  requestedAmount: number | null;
  currency: string | null;
  dataPoints: DataPoint[];
  scoringCriteria: ScoringCriterion[];
  overallConfidence: Confidence;
  /** Material missing points or unscored criteria — never invent filler. */
  gaps: string[];
  notes: string[];
};

export type RedFlagId =
  | "incomplete_data"
  | "outlier_financials"
  | "concentration_risk"
  | "policy_exception";

export type RiskSeverity = "low" | "medium" | "high" | "critical";

export type RedFlag = {
  id: RedFlagId;
  label: string;
  severity: RiskSeverity;
  triggered: boolean;
  rationale: string;
  evidence: string | null;
  recommendation: string;
};

export type RedFlagReport = {
  overallSeverity: RiskSeverity;
  score: number;
  flags: RedFlag[];
  assumptions: string[];
  computedAt: string;
};

export type DecisionRecommendation = "approve" | "decline" | "refer";

export type DecisionMemo = {
  title: string;
  riskRating: RiskSeverity;
  recommendation: DecisionRecommendation;
  rationale: string;
  executiveSummary: string;
  keyFindings: string[];
  redFlagsSummary: string[];
  /** Always true — underwriting decisions require human gate. */
  requiresHumanApproval: boolean;
  confidence: Confidence;
  assumptions: string[];
  generatedAt: string;
};

export type ConditionPriority = "required" | "preferred";

export type ConditionItem = {
  id: string;
  text: string;
  groundedIn: string;
  priority: ConditionPriority;
  requiresHumanApproval: boolean;
};

export type ConditionsList = {
  title: string;
  items: ConditionItem[];
  assumptions: string[];
  generatedAt: string;
};

export type ComparativeAssessment =
  | "within_range"
  | "outside_range"
  | "insufficient_data";

export type ComparativeItem = {
  metric: string;
  submittedValue: string;
  /** Threshold or peer metric from submitted data only — never market norms. */
  comparisonBasis: string;
  assessment: ComparativeAssessment;
  note: string;
};

export type ComparativeAnalysis = {
  title: string;
  items: ComparativeItem[];
  assumptions: string[];
  generatedAt: string;
};

export type UnderwritingRecord = {
  id: string;
  userId: string;
  title: string;
  productType: ProductType;
  notes: string | null;
  caseData: UnderwritingCaseData | null;
  redFlags: RedFlagReport | null;
  decisionMemo: DecisionMemo | null;
  conditions: ConditionsList | null;
  comparativeAnalysis: ComparativeAnalysis | null;
  status: "draft" | "scored" | "memoed" | "pending_decision";
  createdAt: Date;
  updatedAt: Date;
};
