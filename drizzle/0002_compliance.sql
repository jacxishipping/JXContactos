CREATE TABLE IF NOT EXISTS "compliance_assessments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(128) DEFAULT 'default' NOT NULL,
  "title" varchar(512) NOT NULL,
  "framework" varchar(32) DEFAULT 'soc2' NOT NULL,
  "notes" text,
  "mapping" jsonb,
  "gap_report" jsonb,
  "status_matrix" jsonb,
  "evidence_package" jsonb,
  "remediation_roadmap" jsonb,
  "status" varchar(32) DEFAULT 'draft' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "compliance_assessments_user_created_idx"
  ON "compliance_assessments" ("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "compliance_assessments_framework_idx"
  ON "compliance_assessments" ("framework");

CREATE INDEX IF NOT EXISTS "compliance_assessments_status_idx"
  ON "compliance_assessments" ("status");
