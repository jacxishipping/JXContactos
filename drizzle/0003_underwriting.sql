CREATE TABLE IF NOT EXISTS "underwriting_cases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(128) DEFAULT 'default' NOT NULL,
  "title" varchar(512) NOT NULL,
  "product_type" varchar(64) DEFAULT 'finance' NOT NULL,
  "notes" text,
  "case_data" jsonb,
  "red_flags" jsonb,
  "decision_memo" jsonb,
  "conditions" jsonb,
  "comparative_analysis" jsonb,
  "status" varchar(32) DEFAULT 'draft' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "underwriting_cases_user_created_idx"
  ON "underwriting_cases" ("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "underwriting_cases_product_type_idx"
  ON "underwriting_cases" ("product_type");

CREATE INDEX IF NOT EXISTS "underwriting_cases_status_idx"
  ON "underwriting_cases" ("status");
