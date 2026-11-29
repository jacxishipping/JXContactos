CREATE TABLE IF NOT EXISTS "research_briefs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(128) DEFAULT 'default' NOT NULL,
  "title" varchar(512) NOT NULL,
  "topic_focus" varchar(64) DEFAULT 'general' NOT NULL,
  "notes" text,
  "research_brief" jsonb,
  "citations" jsonb,
  "sourced_notes" jsonb,
  "synthesis" jsonb,
  "quality_report" jsonb,
  "status" varchar(32) DEFAULT 'draft' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "research_briefs_user_created_idx"
  ON "research_briefs" ("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "research_briefs_topic_focus_idx"
  ON "research_briefs" ("topic_focus");

CREATE INDEX IF NOT EXISTS "research_briefs_status_idx"
  ON "research_briefs" ("status");
