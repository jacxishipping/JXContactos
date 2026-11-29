import type { FrameworkControl, FrameworkId } from "@/lib/compliance/types";

/** SOC 2 Trust Services Criteria — starter subset (Common Criteria). */
const SOC2_CONTROLS: FrameworkControl[] = [
  {
    id: "CC1.1",
    label: "Control environment — integrity and ethics",
    category: "Control Environment",
    description:
      "The entity demonstrates a commitment to integrity and ethical values.",
  },
  {
    id: "CC2.1",
    label: "Communication of information",
    category: "Communication & Information",
    description:
      "The entity obtains or generates and uses relevant, quality information to support the functioning of internal control.",
  },
  {
    id: "CC3.1",
    label: "Risk assessment process",
    category: "Risk Assessment",
    description:
      "The entity specifies objectives with sufficient clarity to enable identification and assessment of risks.",
  },
  {
    id: "CC5.1",
    label: "Control activities selection",
    category: "Control Activities",
    description:
      "The entity selects and develops control activities that contribute to mitigation of risks.",
  },
  {
    id: "CC6.1",
    label: "Logical and physical access controls",
    category: "Logical & Physical Access",
    description:
      "The entity implements logical access security software, infrastructure, and architectures over protected information assets.",
  },
  {
    id: "CC6.2",
    label: "Access provisioning",
    category: "Logical & Physical Access",
    description:
      "Prior to issuing credentials, the entity registers and authorizes new users.",
  },
  {
    id: "CC6.3",
    label: "Access removal / modification",
    category: "Logical & Physical Access",
    description:
      "The entity removes access when appropriate based on changes in role or employment.",
  },
  {
    id: "CC7.1",
    label: "Detection of security events",
    category: "System Operations",
    description:
      "To meet its objectives, the entity uses detection and monitoring procedures.",
  },
  {
    id: "CC7.2",
    label: "Monitoring and anomaly response",
    category: "System Operations",
    description:
      "The entity monitors system components and the operation of controls, and responds to anomalies.",
  },
  {
    id: "CC8.1",
    label: "Change management",
    category: "Change Management",
    description:
      "The entity authorizes, designs, develops, configures, documents, tests, approves, and implements changes.",
  },
  {
    id: "CC9.1",
    label: "Risk mitigation activities",
    category: "Risk Mitigation",
    description:
      "The entity identifies, selects, and develops risk mitigation activities for risks arising from business partners and vendors.",
  },
];

/** ISO 27001 Annex A — extensible stub catalog. */
const ISO27001_CONTROLS: FrameworkControl[] = [
  {
    id: "A.5.1",
    label: "Policies for information security",
    category: "Organizational",
    description: "Information security policy and topic-specific policies.",
  },
  {
    id: "A.8.2",
    label: "Privileged access rights",
    category: "Technological",
    description: "Allocation and use of privileged access rights.",
  },
  {
    id: "A.8.15",
    label: "Logging",
    category: "Technological",
    description: "Logs that record activities, exceptions, faults, and events.",
  },
];

/** HIPAA Security Rule — extensible stub catalog. */
const HIPAA_CONTROLS: FrameworkControl[] = [
  {
    id: "164.308(a)(1)",
    label: "Security management process",
    category: "Administrative",
    description: "Risk analysis and risk management for ePHI.",
  },
  {
    id: "164.312(a)(1)",
    label: "Access control",
    category: "Technical",
    description: "Technical policies and procedures for electronic access to ePHI.",
  },
  {
    id: "164.312(b)",
    label: "Audit controls",
    category: "Technical",
    description: "Hardware, software, and procedural mechanisms that record activity.",
  },
];

/** GDPR — extensible stub catalog. */
const GDPR_CONTROLS: FrameworkControl[] = [
  {
    id: "Art.5",
    label: "Principles relating to processing",
    category: "Principles",
    description: "Lawfulness, fairness, transparency, purpose limitation, etc.",
  },
  {
    id: "Art.32",
    label: "Security of processing",
    category: "Security",
    description: "Appropriate technical and organisational measures.",
  },
  {
    id: "Art.30",
    label: "Records of processing activities",
    category: "Accountability",
    description: "Maintain records of processing activities.",
  },
];

const CATALOG: Record<FrameworkId, FrameworkControl[]> = {
  soc2: SOC2_CONTROLS,
  iso27001: ISO27001_CONTROLS,
  hipaa: HIPAA_CONTROLS,
  gdpr: GDPR_CONTROLS,
};

export const FRAMEWORK_LABELS: Record<FrameworkId, string> = {
  soc2: "SOC 2",
  iso27001: "ISO 27001",
  hipaa: "HIPAA",
  gdpr: "GDPR",
};

export const FRAMEWORK_IDS: FrameworkId[] = [
  "soc2",
  "iso27001",
  "hipaa",
  "gdpr",
];

export function isFrameworkId(value: unknown): value is FrameworkId {
  return (
    typeof value === "string" &&
    (FRAMEWORK_IDS as string[]).includes(value)
  );
}

export function listFrameworkControls(
  framework: FrameworkId,
): FrameworkControl[] {
  return CATALOG[framework] ?? [];
}

export function getFrameworkControl(
  framework: FrameworkId,
  controlId: string,
): FrameworkControl | undefined {
  return listFrameworkControls(framework).find((c) => c.id === controlId);
}
