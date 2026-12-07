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

CREATE INDEX "ix_jobs_ticket_id"
  ON "foundation_jobs" ("ticket_id");

CREATE INDEX "ix_jobs_stale_claim"
  ON "foundation_jobs" ("lease_expires_at")
  WHERE "status" = 'processing';
