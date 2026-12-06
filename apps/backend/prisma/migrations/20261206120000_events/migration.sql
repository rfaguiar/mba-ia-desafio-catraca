CREATE TABLE "events" (
  "id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "starts_at" TIMESTAMPTZ NOT NULL,
  "location" VARCHAR(300) NOT NULL,
  "capacity" INTEGER NOT NULL,
  "occupied_seats" INTEGER NOT NULL DEFAULT 0,
  "price_cents" INTEGER NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_events" PRIMARY KEY ("id"),
  CONSTRAINT "fk_events_owner"
    FOREIGN KEY ("owner_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "ck_events_name_not_blank"
    CHECK (length(trim("name")) >= 2),
  CONSTRAINT "ck_events_location_not_blank"
    CHECK (length(trim("location")) >= 2),
  CONSTRAINT "ck_events_capacity_positive"
    CHECK ("capacity" >= 1),
  CONSTRAINT "ck_events_occupied_range"
    CHECK ("occupied_seats" >= 0 AND "occupied_seats" <= "capacity"),
  CONSTRAINT "ck_events_price_positive"
    CHECK ("price_cents" > 0),
  CONSTRAINT "ck_events_status"
    CHECK ("status" IN ('draft', 'published', 'cancelled'))
);

CREATE INDEX "ix_events_owner_starts_at"
  ON "events" ("owner_id", "starts_at", "id");

CREATE INDEX "ix_events_published_starts_at"
  ON "events" ("starts_at", "id")
  WHERE "status" = 'published';

CREATE INDEX "ix_events_owner_id"
  ON "events" ("owner_id");
