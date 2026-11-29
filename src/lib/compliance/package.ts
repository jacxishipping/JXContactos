import { FRAMEWORK_LABELS } from "@/lib/compliance/frameworks";
import {
  evidenceAgeDays,
  isStaleEvidence,
  STALE_EVIDENCE_DAYS,
} from "@/lib/compliance/gap";
import type {
  ComplianceMapping,
  EvidencePackageItem,
  EvidencePackageSummary,
} from "@/lib/compliance/types";

/**
 * Evidence package summary for audit readiness.
 * Items are ready only when dated, fresh, and OE-tested — never invent readiness.
 */
export function buildEvidencePackageSummary(
  mapping: ComplianceMapping,
  assessmentTitle: string,
  asOf: Date = new Date(),
): EvidencePackageSummary {
  const assumptions: string[] = [
    `Package readiness requires collectedAt within ${STALE_EVIDENCE_DAYS} days and operatingEffectiveness=tested.`,
    "Undated or untested evidence is listed as blocked — dates and OE are never invented.",
  ];

  const items: EvidencePackageItem[] = [];

  for (const control of mapping.controls) {
    for (const evidence of control.evidence) {
      const blockers: string[] = [];
      let freshness: EvidencePackageItem["freshness"] = "unknown";

      if (!evidence.collectedAt) {
        blockers.push("collectedAt unknown");
        freshness = "unknown";
      } else if (isStaleEvidence(evidence, asOf)) {
        const age = evidenceAgeDays(evidence.collectedAt, asOf);
        blockers.push(`stale (${age}d > ${STALE_EVIDENCE_DAYS}d)`);
        freshness = "stale";
      } else {
        freshness = "fresh";
      }

      if (evidence.operatingEffectiveness !== "tested") {
        blockers.push(
          evidence.operatingEffectiveness === "failed"
            ? "operating effectiveness failed"
            : "operating effectiveness not tested",
        );
      }

      if (evidence.populationComplete === false) {
        blockers.push("incomplete population");
      }

      items.push({
        controlId: control.controlId,
        controlLabel: control.controlLabel,
        evidenceId: evidence.id,
        title: evidence.title,
        kind: evidence.kind,
        collectedAt: evidence.collectedAt,
        freshness,
        operatingEffectiveness: evidence.operatingEffectiveness,
        readyForPackage: blockers.length === 0,
        blockers,
      });
    }
  }

  if (items.length === 0) {
    assumptions.push(
      "No evidence items mapped — package is empty until evidence is attached.",
    );
  }

  const readyCount = items.filter((i) => i.readyForPackage).length;
  const blockedCount = items.length - readyCount;
  const staleCount = items.filter((i) => i.freshness === "stale").length;

  return {
    title: `${assessmentTitle} — ${FRAMEWORK_LABELS[mapping.framework]} evidence package`,
    framework: mapping.framework,
    readyCount,
    blockedCount,
    staleCount,
    items,
    assumptions,
    generatedAt: new Date().toISOString(),
  };
}
