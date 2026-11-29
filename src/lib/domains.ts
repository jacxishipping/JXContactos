export const DOMAINS = [
  {
    id: "contract",
    label: "Contract Lifecycle",
    shortLabel: "Contract",
    injectionName: "Contract Lifecycle",
    description: "Vendor contracts, renewals, risk, and obligations",
  },
  {
    id: "compliance",
    label: "Compliance Evidence",
    shortLabel: "Compliance",
    injectionName: "Compliance Evidence & Gap Analysis",
    description: "SOC 2, ISO 27001, HIPAA, GDPR evidence and gaps",
  },
  {
    id: "underwriting",
    label: "Underwriting",
    shortLabel: "Underwriting",
    injectionName: "Underwriting & Decision Support",
    description: "Finance, insurance, credit, and decision memos",
  },
  {
    id: "engineering",
    label: "Specialized Engineering",
    shortLabel: "Engineering",
    injectionName: "Specialized Engineering",
    description: "Next.js, Vercel, TypeScript, and infrastructure",
  },
  {
    id: "research",
    label: "General Research",
    shortLabel: "Research",
    injectionName: "General Research & Analysis",
    description: "Open-ended research and cross-domain analysis",
  },
] as const;

export type DomainId = (typeof DOMAINS)[number]["id"];

export const DEFAULT_DOMAIN: DomainId = "contract";

export function isDomainId(value: unknown): value is DomainId {
  return (
    typeof value === "string" && DOMAINS.some((domain) => domain.id === value)
  );
}

export function getDomain(id: DomainId) {
  return DOMAINS.find((domain) => domain.id === id) ?? DOMAINS[0];
}
