export type Confidence = "low" | "medium" | "high";

export type FrameworkId = "soc2" | "iso27001" | "hipaa" | "gdpr";

export type EvidenceKind =
  | "policy"
  | "procedure"
  | "log"
  | "screenshot"
  | "config"
  | "interview"
  | "population"
  | "other";

export type OperatingEffectiveness =
  | "tested"
  | "not_tested"
  | "failed"
  | null;

export type FrameworkControl = {
  id: string;
  label: string;
  category: string;
  description: string;
};

export type EvidenceItem = {
  id: string;
  title: string;
  /** Free-text description; never invent details not provided. */
  description: string | null;
  kind: EvidenceKind;
  /** ISO date (YYYY-MM-DD) when evidence was collected; null if unknown. */
  collectedAt: string | null;
  /** Whether a full population was covered; null if not applicable / unknown. */
  populationComplete: boolean | null;
  /** Operating effectiveness testing status; null if not assessed. */
  operatingEffectiveness: OperatingEffectiveness;
  /** Verbatim or near-verbatim support; null if none provided. */
  sourceNote: string | null;
  confidence: Confidence | null;
};

export type ControlEvidenceMapping = {
  controlId: string;
  controlLabel: string;
  evidence: EvidenceItem[];
  designNotes: string | null;
  notes: string[];
  confidence: Confidence;
};

export type ComplianceMapping = {
  framework: FrameworkId;
  controls: ControlEvidenceMapping[];
  overallConfidence: Confidence;
  /** Narrative gaps — missing evidence or unmapped controls only. */
  gaps: string[];
  notes: string[];
};

export type GapFlagId =
  | "stale_evidence"
  | "policy_only"
  | "incomplete_population"
  | "missing_operating_effectiveness";

export type GapSeverity = "low" | "medium" | "high" | "critical";

export type GapFlag = {
  id: GapFlagId;
  controlId: string;
  label: string;
  severity: GapSeverity;
  triggered: boolean;
  rationale: string;
  evidence: string | null;
  recommendation: string;
};

export type GapReport = {
  overallSeverity: GapSeverity;
  score: number;
  flags: GapFlag[];
  assumptions: string[];
  computedAt: string;
};

export type ControlStatus = "satisfied" | "partial" | "gap" | "unmapped";

export type ControlStatusRow = {
  controlId: string;
  label: string;
  category: string;
  status: ControlStatus;
  evidenceCount: number;
  triggeredFlagIds: GapFlagId[];
  confidence: Confidence | null;
};

export type ControlStatusMatrix = {
  framework: FrameworkId;
  rows: ControlStatusRow[];
  summary: {
    satisfied: number;
    partial: number;
    gap: number;
    unmapped: number;
  };
  computedAt: string;
};

export type EvidencePackageItem = {
  controlId: string;
  controlLabel: string;
  evidenceId: string;
  title: string;
  kind: EvidenceKind;
  collectedAt: string | null;
  freshness: "fresh" | "stale" | "unknown";
  operatingEffectiveness: OperatingEffectiveness;
  readyForPackage: boolean;
  blockers: string[];
};

export type EvidencePackageSummary = {
  title: string;
  framework: FrameworkId;
  readyCount: number;
  blockedCount: number;
  staleCount: number;
  items: EvidencePackageItem[];
  assumptions: string[];
  generatedAt: string;
};

export type RemediationPriority = "p0" | "p1" | "p2" | "p3";

export type RemediationItem = {
  id: string;
  controlId: string;
  topic: string;
  action: string;
  groundedIn: string;
  priority: RemediationPriority;
  requiresHumanApproval: boolean;
  confidence: Confidence;
};

export type RemediationRoadmap = {
  title: string;
  executiveSummary: string;
  items: RemediationItem[];
  openGaps: string[];
  assumptions: string[];
  confidence: Confidence;
  generatedAt: string;
};

export type ComplianceRecord = {
  id: string;
  userId: string;
  title: string;
  framework: FrameworkId;
  notes: string | null;
  mapping: ComplianceMapping | null;
  gapReport: GapReport | null;
  statusMatrix: ControlStatusMatrix | null;
  evidencePackage: EvidencePackageSummary | null;
  remediationRoadmap: RemediationRoadmap | null;
  status: "draft" | "mapped" | "analyzed" | "remediating";
  createdAt: Date;
  updatedAt: Date;
};
