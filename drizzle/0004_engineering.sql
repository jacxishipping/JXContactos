CREATE TABLE IF NOT EXISTS "engineering_briefs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(128) DEFAULT 'default' NOT NULL,
  "title" varchar(512) NOT NULL,
  "stack_focus" varchar(64) DEFAULT 'general' NOT NULL,
  "notes" text,
  "issue_brief" jsonb,
  "architecture_notes" jsonb,
  "fix_plan" jsonb,
  "pr_draft" jsonb,
  "quality_report" jsonb,
  "status" varchar(32) DEFAULT 'draft' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "engineering_briefs_user_created_idx"
  ON "engineering_briefs" ("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "engineering_briefs_stack_focus_idx"
  ON "engineering_briefs" ("stack_focus");

CREATE INDEX IF NOT EXISTS "engineering_briefs_status_idx"
  ON "engineering_briefs" ("status");
