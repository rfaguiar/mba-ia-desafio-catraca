CREATE TABLE "tickets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "event_id" UUID NOT NULL,
  "participant_id" UUID,
  "channel" VARCHAR(16) NOT NULL,
  "buyer_email" VARCHAR(320),
  "price_cents" INTEGER NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
  "checked_in" BOOLEAN NOT NULL DEFAULT false,
  "checked_in_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_tickets" PRIMARY KEY ("id"),
  CONSTRAINT "fk_tickets_event"
    FOREIGN KEY ("event_id") REFERENCES "events"("id")
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "fk_tickets_participant"
    FOREIGN KEY ("participant_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "uq_tickets_code" UNIQUE ("code"),
  CONSTRAINT "ck_tickets_channel_identity"
    CHECK (
      ("channel" = 'web' AND "participant_id" IS NOT NULL AND "buyer_email" IS NULL)
      OR
      ("channel" = 'partner' AND "participant_id" IS NULL AND "buyer_email" IS NOT NULL)
    ),
  CONSTRAINT "ck_tickets_status"
    CHECK ("status" IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  CONSTRAINT "ck_tickets_price"
    CHECK ("price_cents" > 0),
  CONSTRAINT "ck_tickets_checked_in"
    CHECK ("checked_in" = false OR "status" = 'confirmed')
);

CREATE INDEX "ix_tickets_event_status"
  ON "tickets" ("event_id", "status");

CREATE INDEX "ix_tickets_participant_created"
  ON "tickets" ("participant_id", "created_at" DESC)
  WHERE "participant_id" IS NOT NULL;

CREATE INDEX "ix_tickets_pending"
  ON "tickets" ("event_id", "created_at")
  WHERE "status" = 'pending';

ALTER TABLE "foundation_jobs"
  ADD COLUMN "ticket_id" UUID,
  ADD COLUMN "lease_expires_at" TIMESTAMPTZ,
  ADD COLUMN "gateway_completed_at" TIMESTAMPTZ;

ALTER TABLE "foundation_jobs"
  ADD CONSTRAINT "fk_foundation_jobs_ticket"
    FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id")
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  ADD CONSTRAINT "ck_jobs_payment_ticket"
    CHECK (
      ("kind" = 'process_payment' AND "ticket_id" IS NOT NULL)
      OR "kind" <> 'process_payment'
    );

CREATE UNIQUE INDEX "uq_jobs_ticket_payment"
  ON "foundation_jobs" ("ticket_id")
  WHERE "kind" = 'process_payment';

CREATE INDEX "ix_jobs_payment_claim"
  ON "foundation_jobs" ("kind", "status", "available_at", "created_at");

CREATE INDEX "ix_jobs_stale_claim"
  ON "foundation_jobs" ("lease_expires_at")
  WHERE "status" = 'processing';
