import { listFrameworkControls } from "@/lib/compliance/frameworks";
import type {
  ComplianceMapping,
  ControlStatus,
  ControlStatusMatrix,
  ControlStatusRow,
  GapFlagId,
  GapReport,
} from "@/lib/compliance/types";

function statusForControl(
  evidenceCount: number,
  triggeredIds: GapFlagId[],
): ControlStatus {
  if (evidenceCount === 0) return "unmapped";
  if (triggeredIds.length === 0) return "satisfied";
  if (triggeredIds.length >= 3 || triggeredIds.includes("missing_operating_effectiveness")) {
    // Heavy gaps → gap; lighter mix → partial
    if (
      triggeredIds.includes("missing_operating_effectiveness") &&
      evidenceCount === 0
    ) {
      return "gap";
    }
    if (triggeredIds.length >= 2) return "gap";
    return "partial";
  }
  return "partial";
}

/**
 * Build control status matrix from framework catalog + mapping + gap flags.
 * Unmapped catalog controls appear as unmapped (never invent evidence).
 */
export function buildControlStatusMatrix(
  mapping: ComplianceMapping,
  gapReport: GapReport,
): ControlStatusMatrix {
  const catalog = listFrameworkControls(mapping.framework);
  const byId = new Map(mapping.controls.map((c) => [c.controlId, c]));

  const flagsByControl = new Map<string, GapFlagId[]>();
  for (const flag of gapReport.flags) {
    if (!flag.triggered) continue;
    const list = flagsByControl.get(flag.controlId) ?? [];
    list.push(flag.id);
    flagsByControl.set(flag.controlId, list);
  }

  const rows: ControlStatusRow[] = catalog.map((control) => {
    const mapped = byId.get(control.id);
    const evidenceCount = mapped?.evidence.length ?? 0;
    const triggeredFlagIds = flagsByControl.get(control.id) ?? [];
    const status = mapped
      ? statusForControl(evidenceCount, triggeredFlagIds)
      : "unmapped";

    return {
      controlId: control.id,
      label: control.label,
      category: control.category,
      status,
      evidenceCount,
      triggeredFlagIds,
      confidence: mapped?.confidence ?? null,
    };
  });

  // Include any mapped control ids not in the catalog (custom / future)
  for (const mapped of mapping.controls) {
    if (rows.some((r) => r.controlId === mapped.controlId)) continue;
    const triggeredFlagIds = flagsByControl.get(mapped.controlId) ?? [];
    rows.push({
      controlId: mapped.controlId,
      label: mapped.controlLabel,
      category: "Custom",
      status: statusForControl(mapped.evidence.length, triggeredFlagIds),
      evidenceCount: mapped.evidence.length,
      triggeredFlagIds,
      confidence: mapped.confidence,
    });
  }

  const summary = {
    satisfied: rows.filter((r) => r.status === "satisfied").length,
    partial: rows.filter((r) => r.status === "partial").length,
    gap: rows.filter((r) => r.status === "gap").length,
    unmapped: rows.filter((r) => r.status === "unmapped").length,
  };

  return {
    framework: mapping.framework,
    rows,
    summary,
    computedAt: new Date().toISOString(),
  };
}
