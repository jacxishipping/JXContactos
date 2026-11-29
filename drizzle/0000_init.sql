CREATE TABLE IF NOT EXISTS "memories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(128) DEFAULT 'default' NOT NULL,
  "domain" varchar(64) NOT NULL,
  "kind" varchar(64) DEFAULT 'note' NOT NULL,
  "content" text NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "memories_domain_created_idx"
  ON "memories" ("domain", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "memories_user_domain_idx"
  ON "memories" ("user_id", "domain");
