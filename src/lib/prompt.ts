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

export function buildRuntimeInjection(
  domainId: DomainId,
  userContext: string,
): string {
  const domain = getDomain(domainId);
  const context = userContext.trim() || "No stored memory for this domain yet.";

  return [
    "### Runtime Context (injected per request)",
    `Active Domain: ${domain.injectionName}`,
    `User Context: ${context}`,
  ].join("\n");
}

export function buildInstructions(
  domainId: DomainId,
  userContext: string,
): string {
  return `${getBaseSystemPrompt()}\n\n${buildRuntimeInjection(domainId, userContext)}`;
}
