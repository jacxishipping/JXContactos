export type Confidence = "low" | "medium" | "high";

export type ResearchTopicFocus =
  | "general"
  | "market"
  | "competitive"
  | "technical"
  | "policy"
  | "academic";

/** Citation stub — only fields present in intake; never invent sources. */
export type CitationStub = {
  id: string;
  title: string | null;
  /** URL, DOI, file path, or other locator — null when not provided. */
  locator: string | null;
  publisher: string | null;
  publishedDate: string | null;
  accessedDate: string | null;
  excerpt: string | null;
  missing: boolean;
  confidence: Confidence | null;
};

export type ResearchBrief = {
  topicFocus: ResearchTopicFocus;
  question: string | null;
  scope: string[];
  constraints: string[];
  knownFacts: string[];
  openQuestions: string[];
  overallConfidence: Confidence;
  /** Material missing facts / sources — never invent citations to fill gaps. */
  gaps: string[];
  notes: string[];
};

export type SourcedNote = {
  id: string;
  claim: string;
  /** Citation stub ids this claim cites — empty = unsourced. */
  citationIds: string[];
  evidenceExcerpt: string | null;
  confidence: Confidence | null;
  /** True when this is interpretive analysis rather than a raw fact note. */
  isAnalysis: boolean;
};

export type SourcedNotesPack = {
  notes: SourcedNote[];
  orphanClaims: string[];
  citationCount: number;
  unsourcedCount: number;
  generatedAt: string;
};

export type SynthesisFinding = {
  id: string;
  text: string;
  citationIds: string[];
  groundedIn: string;
};

export type SynthesisRecommendation = {
  id: string;
  text: string;
  owner: string | null;
  rationale: string;
  groundedIn: string;
  requiresHumanApproval: boolean;
};

/**
 * Synthesis with analysis and recommendations in separate sections.
 * Never blend recommendations into analysis findings.
 */
export type ResearchSynthesis = {
  title: string;
  executiveSummary: string;
  analysis: {
    findings: SynthesisFinding[];
    assumptions: string[];
    gaps: string[];
  };
  recommendations: {
    items: SynthesisRecommendation[];
    /** Always true — research recommendations need human gate. */
    requiresHumanApproval: boolean;
  };
  generatedAt: string;
};

export type ResearchFlagId =
  | "missing_sources"
  | "unsourced_claims"
  | "citation_stub_incomplete"
  | "high_stakes_recommendation";

export type RiskSeverity = "low" | "medium" | "high" | "critical";

export type ResearchQualityFlag = {
  id: ResearchFlagId;
  label: string;
  severity: RiskSeverity;
  triggered: boolean;
  rationale: string;
  evidence: string | null;
  recommendation: string;
};

export type ResearchQualityReport = {
  overallSeverity: RiskSeverity;
  score: number;
  flags: ResearchQualityFlag[];
  assumptions: string[];
  computedAt: string;
};

export type ResearchRecord = {
  id: string;
  userId: string;
  title: string;
  topicFocus: ResearchTopicFocus;
  notes: string | null;
  researchBrief: ResearchBrief | null;
  citations: CitationStub[] | null;
  sourcedNotes: SourcedNotesPack | null;
  synthesis: ResearchSynthesis | null;
  qualityReport: ResearchQualityReport | null;
  status: "draft" | "briefed" | "synthesized" | "pending_approval";
  createdAt: Date;
  updatedAt: Date;
};
