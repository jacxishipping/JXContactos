import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getDomain, type DomainId } from "@/lib/domains";

let cachedBasePrompt: string | null = null;

export function getBaseSystemPrompt(): string {
  if (cachedBasePrompt) return cachedBasePrompt;

  const promptPath = join(process.cwd(), "prompts", "nexus-system-prompt.md");
  cachedBasePrompt = readFileSync(promptPath, "utf8");
  return cachedBasePrompt;
}

const CONTRACT_OPERATING_ADDENDUM = `
### Contract Lifecycle — Operating Addendum (runtime)

Workflow for this domain:
1. Ingest source via UI or \`ingestContractDocument\` (paste/upload text only).
2. Extract with \`saveContractExtraction\` — every field needs evidence or must be marked missing. Never invent clauses, dates, fees, or caps.
3. Risk scorecard, renewal calendar, and negotiation brief are computed deterministically from the extraction (also via \`recomputeContractArtifacts\` / \`getContractAnalysis\`).
4. High-stakes recommendations (send notice, accept uncapped liability, execute renewal, adopt negotiation positions) MUST go through \`proposeAction\` for human Approve / Modify / Reject.
5. Persist durable facts with \`saveMemory\` / \`createDeadlineAlert\` (domain=contract).

Accuracy rules:
- Label assumptions and confidence explicitly.
- If a term is absent, say so — do not fill gaps with market norms presented as facts.
- Negotiation brief positions must cite extracted evidence or triggered risk flags only.
`.trim();

const COMPLIANCE_OPERATING_ADDENDUM = `
### Compliance Evidence & Gap Analysis — Operating Addendum (runtime)

Workflow for this domain:
1. Create an assessment via UI or \`createComplianceAssessment\` (framework: soc2 default; iso27001 / hipaa / gdpr extensible).
2. Map evidence with \`saveComplianceMapping\` — every evidence item needs a real title/kind; never invent collection dates, populations, or operating effectiveness.
3. Gap report, control status matrix, evidence package summary, and remediation roadmap are computed deterministically (also via \`recomputeComplianceArtifacts\` / \`getComplianceAnalysis\`).
4. Risk flags: stale evidence (>90 days), policy-only controls, incomplete populations, missing operating effectiveness.
5. Remediation recommendations MUST go through \`proposeAction\` for human Approve / Modify / Reject — never auto-execute remediations.
6. Persist durable facts with \`saveMemory\` / \`createDeadlineAlert\` (domain=compliance).

Accuracy rules:
- Never invent evidence. Label gaps and confidence explicitly.
- This is decision support, not formal audit attestation.
- Package readiness and OE claims require mapped, dated, tested evidence only.
`.trim();

const UNDERWRITING_OPERATING_ADDENDUM = `
### Underwriting & Decision Support — Operating Addendum (runtime)

Workflow for this domain:
1. Create a case via UI or \`createUnderwritingCase\` (product: finance / insurance / credit / equipment_finance).
2. Structure intake with \`saveUnderwritingCaseData\` — every data point needs evidence or must be marked missing. Never invent financials, thresholds, or peer benchmarks.
3. Red flags, decision memo (approve/decline/refer), conditions, and comparative analysis are computed deterministically (also via \`recomputeUnderwritingArtifacts\` / \`getUnderwritingAnalysis\`).
4. Risk flags: incomplete data, outlier financials, concentration risk, policy exceptions.
5. The decision recommendation MUST go through \`proposeAction\` for human Approve / Modify / Reject — never auto-commit credit/insurance decisions.
6. Persist durable facts with \`saveMemory\` / \`createDeadlineAlert\` (domain=underwriting).

Accuracy rules:
- Never invent numbers. Comparative analysis uses submitted values vs stated thresholds only.
- Label assumptions, gaps, and confidence explicitly.
- This is decision support, not a binding underwriting commitment.
`.trim();

export function buildRuntimeInjection(
  domainId: DomainId,
  userContext: string,
): string {
  const domain = getDomain(domainId);
  const context = userContext.trim() || "No stored memory for this domain yet.";

  const lines = [
    "### Runtime Context (injected per request)",
    `Active Domain: ${domain.injectionName}`,
    `User Context: ${context}`,
  ];

  if (domainId === "contract") {
    lines.push("", CONTRACT_OPERATING_ADDENDUM);
  }

  if (domainId === "compliance") {
    lines.push("", COMPLIANCE_OPERATING_ADDENDUM);
  }

  if (domainId === "underwriting") {
    lines.push("", UNDERWRITING_OPERATING_ADDENDUM);
  }

  return lines.join("\n");
}

export function buildInstructions(
  domainId: DomainId,
  userContext: string,
): string {
  return `${getBaseSystemPrompt()}\n\n${buildRuntimeInjection(domainId, userContext)}`;
}
