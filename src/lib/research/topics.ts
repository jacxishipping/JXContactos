import type { ResearchTopicFocus } from "@/lib/research/types";

export const TOPIC_FOCUS_IDS = [
  "general",
  "market",
  "competitive",
  "technical",
  "policy",
  "academic",
] as const satisfies readonly ResearchTopicFocus[];

export const TOPIC_FOCUS_LABELS: Record<ResearchTopicFocus, string> = {
  general: "General research",
  market: "Market / industry",
  competitive: "Competitive landscape",
  technical: "Technical / product",
  policy: "Policy / regulatory",
  academic: "Academic / literature",
};

export function isTopicFocus(value: unknown): value is ResearchTopicFocus {
  return (
    typeof value === "string" &&
    (TOPIC_FOCUS_IDS as readonly string[]).includes(value)
  );
}

export type TopicHint = {
  id: string;
  label: string;
  description: string;
  /** Suggested fields to look for in intake. */
  intakeKeys: string[];
};

const SHARED_HINTS: TopicHint[] = [
  {
    id: "question_clarity",
    label: "Research question clarity",
    description: "Whether a clear question / objective is stated",
    intakeKeys: ["question", "objective"],
  },
  {
    id: "source_presence",
    label: "Source presence",
    description: "Named sources, URLs, DOIs, or documents in the intake",
    intakeKeys: ["sources", "url", "doi", "document"],
  },
];

const BY_TOPIC: Record<ResearchTopicFocus, TopicHint[]> = {
  general: SHARED_HINTS,
  market: [
    ...SHARED_HINTS,
    {
      id: "market_scope",
      label: "Market scope",
      description: "Geography, segment, and time window only if stated",
      intakeKeys: ["geography", "segment", "time_window"],
    },
  ],
  competitive: [
    ...SHARED_HINTS,
    {
      id: "competitor_list",
      label: "Named competitors",
      description: "Competitor names only if provided — never invent peers",
      intakeKeys: ["competitors", "products"],
    },
  ],
  technical: [
    ...SHARED_HINTS,
    {
      id: "tech_surface",
      label: "Technical surface",
      description: "Stack, APIs, or docs referenced only when present",
      intakeKeys: ["stack", "api", "docs"],
    },
  ],
  policy: [
    ...SHARED_HINTS,
    {
      id: "jurisdiction",
      label: "Jurisdiction / framework",
      description: "Regulation or jurisdiction only if stated",
      intakeKeys: ["jurisdiction", "framework", "regulation"],
    },
  ],
  academic: [
    ...SHARED_HINTS,
    {
      id: "literature",
      label: "Literature anchors",
      description: "Papers, authors, DOIs only if provided — never invent",
      intakeKeys: ["paper", "author", "doi", "year"],
    },
  ],
};

export function listTopicHints(topicFocus: ResearchTopicFocus): TopicHint[] {
  return BY_TOPIC[topicFocus] ?? SHARED_HINTS;
}
