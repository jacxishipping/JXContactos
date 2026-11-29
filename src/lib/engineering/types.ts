export type Confidence = "low" | "medium" | "high";

export type StackFocus =
  | "nextjs"
  | "vercel"
  | "react"
  | "typescript"
  | "ai_sdk"
  | "database"
  | "general";

export type EnvironmentFact = {
  id: string;
  key: string;
  /** Value only from provided context; null when missing — never invent. */
  value: string | null;
  missing: boolean;
  evidence: string | null;
  confidence: Confidence | null;
};

export type IssueBrief = {
  stackFocus: StackFocus;
  summary: string | null;
  symptoms: string[];
  reproductionSteps: string[];
  expectedBehavior: string | null;
  actualBehavior: string | null;
  environment: EnvironmentFact[];
  constraints: string[];
  /** Paths / modules only if named in the intake — never invent repo layout. */
  relevantFiles: string[];
  overallConfidence: Confidence;
  /** Material missing facts — never invent framework behavior to fill gaps. */
  gaps: string[];
  notes: string[];
};

export type ArchitectureComponent = {
  id: string;
  name: string;
  role: string;
  /** Citation into intake / brief only. */
  groundedIn: string;
};

export type ArchitectureNotes = {
  title: string;
  overview: string;
  components: ArchitectureComponent[];
  dataFlow: string[];
  risks: string[];
  assumptions: string[];
  /** Explicitly called out as not stated in the source. */
  undocumentedAreas: string[];
  generatedAt: string;
};

export type FixStepRisk = "low" | "medium" | "high";

export type FixPlanStep = {
  id: string;
  order: number;
  action: string;
  rationale: string;
  groundedIn: string;
  filesLikelyTouched: string[];
  requiresHumanApproval: boolean;
  risk: FixStepRisk;
};

export type FixPlan = {
  title: string;
  steps: FixPlanStep[];
  verification: string[];
  rollback: string | null;
  assumptions: string[];
  generatedAt: string;
};

export type PrDraft = {
  title: string;
  summary: string;
  changes: string[];
  testPlan: string[];
  risks: string[];
  groundedIn: string[];
  /** Always true — PR merge / deploy proposals need human gate. */
  requiresHumanApproval: boolean;
  assumptions: string[];
  generatedAt: string;
};

export type EngFlagId =
  | "missing_repro"
  | "undocumented_assumption"
  | "speculative_api"
  | "high_stakes_change";

export type RiskSeverity = "low" | "medium" | "high" | "critical";

export type EngQualityFlag = {
  id: EngFlagId;
  label: string;
  severity: RiskSeverity;
  triggered: boolean;
  rationale: string;
  evidence: string | null;
  recommendation: string;
};

export type EngQualityReport = {
  overallSeverity: RiskSeverity;
  score: number;
  flags: EngQualityFlag[];
  assumptions: string[];
  computedAt: string;
};

export type EngineeringRecord = {
  id: string;
  userId: string;
  title: string;
  stackFocus: StackFocus;
  notes: string | null;
  issueBrief: IssueBrief | null;
  architectureNotes: ArchitectureNotes | null;
  fixPlan: FixPlan | null;
  prDraft: PrDraft | null;
  qualityReport: EngQualityReport | null;
  status: "draft" | "briefed" | "planned" | "pr_ready" | "pending_approval";
  createdAt: Date;
  updatedAt: Date;
};
