CREATE TABLE IF NOT EXISTS "contracts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(128) DEFAULT 'default' NOT NULL,
  "title" varchar(512) NOT NULL,
  "source_text" text NOT NULL,
  "source_kind" varchar(32) DEFAULT 'paste' NOT NULL,
  "file_name" varchar(512),
  "extraction" jsonb,
  "risk_scorecard" jsonb,
  "renewal_calendar" jsonb,
  "negotiation_brief" jsonb,
  "status" varchar(32) DEFAULT 'ingested' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "contracts_user_created_idx"
  ON "contracts" ("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "contracts_status_idx"
  ON "contracts" ("status");
