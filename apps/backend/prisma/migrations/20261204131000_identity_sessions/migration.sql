CREATE TABLE "sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "token_hash" CHAR(64) NOT NULL,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "revoked_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_sessions" PRIMARY KEY ("id"),
  CONSTRAINT "uq_sessions_token_hash" UNIQUE ("token_hash"),
  CONSTRAINT "fk_sessions_user"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "ck_sessions_expiry_after_creation"
    CHECK ("expires_at" > "created_at"),
  CONSTRAINT "ck_sessions_revocation_after_creation"
    CHECK ("revoked_at" IS NULL OR "revoked_at" >= "created_at")
);

CREATE INDEX "ix_sessions_user_created"
  ON "sessions" ("user_id", "created_at" DESC);

CREATE INDEX "ix_sessions_active_expiry"
  ON "sessions" ("expires_at")
  WHERE "revoked_at" IS NULL;
