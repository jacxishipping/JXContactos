import type { CitationStub } from "@/lib/research/types";

/**
 * Normalize citation stubs from intake.
 * Never invents title, locator, publisher, or dates — marks incomplete stubs.
 */
export function normalizeCitationStubs(
  citations: CitationStub[],
): CitationStub[] {
  return citations.map((c) => {
    const title = c.title?.trim() || null;
    const locator = c.locator?.trim() || null;
    const publisher = c.publisher?.trim() || null;
    const publishedDate = c.publishedDate?.trim() || null;
    const accessedDate = c.accessedDate?.trim() || null;
    const excerpt = c.excerpt?.trim() || null;
    const incomplete = !title && !locator;
    return {
      ...c,
      title,
      locator,
      publisher,
      publishedDate,
      accessedDate,
      excerpt,
      missing: c.missing || incomplete,
      confidence: incomplete ? null : c.confidence,
    };
  });
}

export function isCitationIncomplete(c: CitationStub): boolean {
  return c.missing || (!c.title && !c.locator) || Boolean(c.title && !c.locator);
}

export function formatCitationLabel(c: CitationStub): string {
  const parts = [
    c.title ?? "(untitled)",
    c.locator ?? "(no locator)",
    c.publisher,
  ].filter(Boolean);
  return parts.join(" · ");
}
