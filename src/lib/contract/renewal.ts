import type {
  Confidence,
  ContractExtraction,
  RenewalCalendar,
  RenewalEvent,
} from "@/lib/contract/types";

function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  // Prefer explicit ISO-like dates only — avoid inventing from vague phrases.
  const iso = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) {
    const d = new Date(`${iso[1]}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  // Only accept when the source looks like a concrete calendar date
  if (!/\d{4}|\d{1,2}[\/\-]\d{1,2}/.test(trimmed)) return null;
  return new Date(parsed);
}

function daysBetween(from: Date, to: Date): number {
  const ms = to.getTime() - from.getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

function noticeDays(extraction: ContractExtraction): number | null {
  if (
    !extraction.noticePeriodDays.missing &&
    typeof extraction.noticePeriodDays.value === "number"
  ) {
    return extraction.noticePeriodDays.value;
  }

  const text = [
    extraction.noticePeriod.value,
    extraction.noticePeriod.evidence,
  ]
    .filter(Boolean)
    .join(" ");
  if (!text) return null;

  const dayMatch = text.match(/(\d+)\s*(?:calendar\s*)?days?/i);
  if (dayMatch) return Number(dayMatch[1]);
  const monthMatch = text.match(/(\d+)\s*months?/i);
  if (monthMatch) return Number(monthMatch[1]) * 30;
  return null;
}

function autoRenews(extraction: ContractExtraction): boolean | null {
  if (extraction.autoRenewal.missing) return null;
  if (typeof extraction.autoRenewal.value === "boolean") {
    return extraction.autoRenewal.value;
  }
  const blob = [
    String(extraction.autoRenewal.value ?? ""),
    extraction.autoRenewal.evidence ?? "",
  ]
    .join(" ")
    .toLowerCase();
  if (!blob.trim()) return null;
  if (/\bdoes\s+not\s+auto[- ]?renew\b|\bno\s+auto[- ]?renew/.test(blob)) {
    return false;
  }
  if (/\bauto[- ]?renew/.test(blob)) return true;
  return null;
}

/**
 * Build renewal / notice calendar strictly from extracted dates and notice terms.
 * Events without computable dates are listed with date=null rather than invented.
 */
export function buildRenewalCalendar(
  extraction: ContractExtraction,
  now = new Date(),
): RenewalCalendar {
  const assumptions: string[] = [];
  const events: RenewalEvent[] = [];
  const end = parseIsoDate(extraction.endDate.value);
  const notice = noticeDays(extraction);
  const renews = autoRenews(extraction);
  const confidence: Confidence | null =
    extraction.endDate.confidence ?? extraction.noticePeriod.confidence;

  if (end) {
    events.push({
      id: "term-end",
      label: "Initial term end / renewal date",
      date: end.toISOString().slice(0, 10),
      kind: renews === false ? "term_end" : "renewal",
      daysUntil: daysBetween(now, end),
      sourceFields: ["endDate", "autoRenewal"],
      notes:
        renews === true
          ? "Auto-renewal indicated; this date is the renewal boundary from extraction."
          : renews === false
            ? "Auto-renewal not indicated; treat as term end unless amended."
            : "Auto-renewal status unclear from extraction.",
      confidence: extraction.endDate.confidence,
    });

    if (notice !== null) {
      const noticeDeadline = new Date(end);
      noticeDeadline.setUTCDate(noticeDeadline.getUTCDate() - notice);
      events.push({
        id: "notice-deadline",
        label: "Non-renewal / termination notice deadline",
        date: noticeDeadline.toISOString().slice(0, 10),
        kind: "notice_deadline",
        daysUntil: daysBetween(now, noticeDeadline),
        sourceFields: ["endDate", "noticePeriod", "noticePeriodDays"],
        notes: `Computed as end date minus ${notice}-day notice window from extraction.`,
        confidence,
      });
      assumptions.push(
        `Notice deadline derived as endDate − ${notice} days; confirm calendar-day vs business-day convention with counsel.`,
      );
    } else {
      events.push({
        id: "notice-deadline-unknown",
        label: "Notice deadline (date unknown)",
        date: null,
        kind: "notice_deadline",
        daysUntil: null,
        sourceFields: ["noticePeriod"],
        notes: extraction.noticePeriod.missing
          ? "Notice period missing from source; cannot compute deadline."
          : "Notice period present but not convertible to days; cannot compute deadline.",
        confidence: extraction.noticePeriod.confidence,
      });
    }
  } else {
    assumptions.push(
      "No concrete end/renewal date extracted; calendar lists open items without invented dates.",
    );
    events.push({
      id: "renewal-unknown",
      label: "Renewal / term-end date unknown",
      date: null,
      kind: "unknown",
      daysUntil: null,
      sourceFields: ["endDate", "term"],
      notes: extraction.term.missing
        ? "Term and end date not found in source."
        : `Term language present (${extraction.term.value ?? "see evidence"}) but no computable end date.`,
      confidence: extraction.term.confidence ?? extraction.endDate.confidence,
    });

    if (!extraction.noticePeriod.missing) {
      events.push({
        id: "notice-window",
        label: "Notice window (relative)",
        date: null,
        kind: "notice_deadline",
        daysUntil: null,
        sourceFields: ["noticePeriod"],
        notes: `Extracted notice: ${extraction.noticePeriod.value ?? extraction.noticePeriod.evidence}`,
        confidence: extraction.noticePeriod.confidence,
      });
    }
  }

  events.sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date.localeCompare(b.date);
  });

  return {
    events,
    assumptions,
    computedAt: new Date().toISOString(),
  };
}
