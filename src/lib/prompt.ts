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

  return lines.join("\n");
}

export function buildInstructions(
  domainId: DomainId,
  userContext: string,
): string {
  return `${getBaseSystemPrompt()}\n\n${buildRuntimeInjection(domainId, userContext)}`;
}
