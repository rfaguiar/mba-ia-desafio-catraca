BEGIN;

ALTER TABLE "events"
  ADD COLUMN "cancelled_at" TIMESTAMPTZ,
  ADD COLUMN "cancelled_by_id" UUID;

UPDATE "events"
SET
  "cancelled_at" = COALESCE("cancelled_at", "updated_at"),
  "cancelled_by_id" = COALESCE("cancelled_by_id", "owner_id"),
  "occupied_seats" = 0
WHERE "status" = 'cancelled';

ALTER TABLE "events"
  ADD CONSTRAINT "fk_events_cancelled_by"
    FOREIGN KEY ("cancelled_by_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  ADD CONSTRAINT "ck_events_cancelled_shape"
    CHECK (
      ("status" = 'cancelled'
        AND "cancelled_at" IS NOT NULL
        AND "cancelled_by_id" IS NOT NULL)
      OR
      ("status" <> 'cancelled'
        AND "cancelled_at" IS NULL
        AND "cancelled_by_id" IS NULL)
    ),
  ADD CONSTRAINT "ck_events_cancelled_occupancy"
    CHECK ("status" <> 'cancelled' OR "occupied_seats" = 0);

CREATE INDEX "ix_events_status_cancelled_at"
  ON "events" ("status", "cancelled_at");

ALTER TABLE "tickets"
  DROP CONSTRAINT "ck_tickets_checked_in",
  ADD CONSTRAINT "ck_tickets_checked_in"
    CHECK (
      "checked_in" = false
      OR "status" IN ('confirmed', 'refunded')
    );

CREATE TEMPORARY TABLE "f08_cancelled_ticket_transitions" ON COMMIT DROP AS
SELECT
  "ticket"."id" AS "ticket_id",
  "ticket"."event_id",
  "ticket"."status" AS "previous_status"
FROM "tickets" AS "ticket"
INNER JOIN "events" AS "event"
  ON "event"."id" = "ticket"."event_id"
WHERE "event"."status" = 'cancelled'
  AND "ticket"."status" IN ('confirmed', 'pending');

UPDATE "foundation_jobs" AS "job"
SET
  "status" = 'completed',
  "locked_at" = NULL,
  "lease_expires_at" = NULL,
  "completed_at" = "event"."cancelled_at",
  "last_error" = NULL
FROM "f08_cancelled_ticket_transitions" AS "transition"
INNER JOIN "events" AS "event"
  ON "event"."id" = "transition"."event_id"
WHERE "job"."ticket_id" = "transition"."ticket_id"
  AND "job"."status" IN ('pending', 'processing');

UPDATE "tickets" AS "ticket"
SET
  "status" = CASE
    WHEN "transition"."previous_status" = 'confirmed' THEN 'refunded'
    ELSE 'cancelled'
  END,
  "updated_at" = CURRENT_TIMESTAMP
FROM "f08_cancelled_ticket_transitions" AS "transition"
WHERE "ticket"."id" = "transition"."ticket_id"
  AND "ticket"."status" = "transition"."previous_status";

CREATE TABLE "event_cancellation_events" (
  "id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "type" VARCHAR(64) NOT NULL DEFAULT 'event.cancelled.v1',
  "aggregate_version" INTEGER NOT NULL DEFAULT 1,
  "actor_id" UUID NOT NULL,
  "cancelled_at" TIMESTAMPTZ NOT NULL,
  "refunded_count" INTEGER NOT NULL DEFAULT 0,
  "cancelled_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_event_cancellation_events" PRIMARY KEY ("id"),
  CONSTRAINT "fk_event_cancellation_event"
    FOREIGN KEY ("event_id") REFERENCES "events"("id")
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "fk_event_cancellation_actor"
    FOREIGN KEY ("actor_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "uq_event_cancellation" UNIQUE ("event_id"),
  CONSTRAINT "ck_event_cancellation_type"
    CHECK ("type" = 'event.cancelled.v1'),
  CONSTRAINT "ck_event_cancellation_counts"
    CHECK ("refunded_count" >= 0 AND "cancelled_count" >= 0)
);

INSERT INTO "event_cancellation_events" (
  "id",
  "event_id",
  "actor_id",
  "cancelled_at",
  "refunded_count",
  "cancelled_count"
)
SELECT
  gen_random_uuid(),
  "event"."id",
  "event"."cancelled_by_id",
  "event"."cancelled_at",
  COUNT("transition"."ticket_id") FILTER (
    WHERE "transition"."previous_status" = 'confirmed'
  )::INTEGER,
  COUNT("transition"."ticket_id") FILTER (
    WHERE "transition"."previous_status" = 'pending'
  )::INTEGER
FROM "events" AS "event"
LEFT JOIN "f08_cancelled_ticket_transitions" AS "transition"
  ON "transition"."event_id" = "event"."id"
WHERE "event"."status" = 'cancelled'
GROUP BY
  "event"."id",
  "event"."cancelled_by_id",
  "event"."cancelled_at"
ON CONFLICT ("event_id") DO NOTHING;

CREATE FUNCTION "prevent_event_cancellation_event_mutation"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'event_cancellation_events is append-only';
END;
$$;

CREATE TRIGGER "trg_event_cancellation_events_append_only"
BEFORE UPDATE OR DELETE ON "event_cancellation_events"
FOR EACH ROW
EXECUTE FUNCTION "prevent_event_cancellation_event_mutation"();

COMMIT;
