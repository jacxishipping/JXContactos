import type { ProductType, ScoringCriterion } from "@/lib/underwriting/types";

export const PRODUCT_TYPE_IDS = [
  "finance",
  "insurance",
  "credit",
  "equipment_finance",
] as const satisfies readonly ProductType[];

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  finance: "Finance",
  insurance: "Insurance",
  credit: "Credit",
  equipment_finance: "Equipment finance",
};

export function isProductType(value: unknown): value is ProductType {
  return (
    typeof value === "string" &&
    (PRODUCT_TYPE_IDS as readonly string[]).includes(value)
  );
}

export type CriterionCatalogEntry = {
  id: string;
  label: string;
  weight: number;
  maxScore: number;
  description: string;
  /** Suggested data-point keys for this criterion. */
  relatedKeys: string[];
};

const SHARED_BASE: CriterionCatalogEntry[] = [
  {
    id: "data_completeness",
    label: "Data completeness",
    weight: 1.5,
    maxScore: 10,
    description: "Coverage of required intake fields from the submission",
    relatedKeys: ["required_docs", "missing_fields"],
  },
  {
    id: "policy_fit",
    label: "Policy fit",
    weight: 1.5,
    maxScore: 10,
    description: "Alignment with stated policy thresholds (no invented norms)",
    relatedKeys: ["policy_exception", "guideline_fit"],
  },
];

const BY_PRODUCT: Record<ProductType, CriterionCatalogEntry[]> = {
  finance: [
    ...SHARED_BASE,
    {
      id: "cash_flow",
      label: "Cash flow / DSCR",
      weight: 2,
      maxScore: 10,
      description: "Debt service coverage and cash generation from submitted figures",
      relatedKeys: ["dscr", "ebitda", "cash_flow", "revenue"],
    },
    {
      id: "leverage",
      label: "Leverage",
      weight: 1.5,
      maxScore: 10,
      description: "Debt/EBITDA or similar leverage from submitted figures",
      relatedKeys: ["debt_ebitda", "leverage", "total_debt"],
    },
    {
      id: "concentration",
      label: "Concentration",
      weight: 1.5,
      maxScore: 10,
      description: "Customer / geography / product concentration from submission",
      relatedKeys: ["concentration_pct", "top_customer_pct", "geo_concentration"],
    },
  ],
  insurance: [
    ...SHARED_BASE,
    {
      id: "loss_history",
      label: "Loss history",
      weight: 2,
      maxScore: 10,
      description: "Loss ratio / claims history from submitted materials",
      relatedKeys: ["loss_ratio", "claims_count", "incurred_losses"],
    },
    {
      id: "exposure",
      label: "Exposure / limits",
      weight: 1.5,
      maxScore: 10,
      description: "Requested limits vs stated exposure from submission",
      relatedKeys: ["requested_limit", "tiv", "exposure"],
    },
    {
      id: "concentration",
      label: "Concentration",
      weight: 1.5,
      maxScore: 10,
      description: "Location / peril / class concentration from submission",
      relatedKeys: ["concentration_pct", "location_concentration", "peril_mix"],
    },
  ],
  credit: [
    ...SHARED_BASE,
    {
      id: "credit_history",
      label: "Credit history",
      weight: 2,
      maxScore: 10,
      description: "Payment history / score only if present in submission",
      relatedKeys: ["credit_score", "delinquencies", "payment_history"],
    },
    {
      id: "capacity",
      label: "Capacity / income",
      weight: 1.5,
      maxScore: 10,
      description: "Income and debt burden from submitted figures",
      relatedKeys: ["income", "dti", "monthly_debt"],
    },
    {
      id: "concentration",
      label: "Concentration / exposure",
      weight: 1.5,
      maxScore: 10,
      description: "Related exposure or industry concentration if stated",
      relatedKeys: ["concentration_pct", "related_exposure", "industry"],
    },
  ],
  equipment_finance: [
    ...SHARED_BASE,
    {
      id: "collateral",
      label: "Collateral / LTV",
      weight: 2,
      maxScore: 10,
      description: "Equipment value and LTV from submitted appraisal/invoice",
      relatedKeys: ["ltv", "equipment_value", "invoice_amount", "down_payment"],
    },
    {
      id: "cash_flow",
      label: "Cash flow / DSCR",
      weight: 1.5,
      maxScore: 10,
      description: "Ability to service equipment payments from submitted figures",
      relatedKeys: ["dscr", "cash_flow", "revenue"],
    },
    {
      id: "concentration",
      label: "Vendor / asset concentration",
      weight: 1.5,
      maxScore: 10,
      description: "Single-vendor or single-asset concentration if stated",
      relatedKeys: ["concentration_pct", "vendor_concentration", "asset_age"],
    },
  ],
};

export function listScoringCriteria(
  productType: ProductType,
): CriterionCatalogEntry[] {
  return BY_PRODUCT[productType] ?? BY_PRODUCT.finance;
}

/** Empty scoring shells for UI / verify — scores stay null until grounded. */
export function emptyScoringShells(
  productType: ProductType,
): ScoringCriterion[] {
  return listScoringCriteria(productType).map((c) => ({
    id: c.id,
    label: c.label,
    weight: c.weight,
    score: null,
    maxScore: c.maxScore,
    rationale: "Not scored — awaiting grounded data points.",
    groundedIn: [],
  }));
}
