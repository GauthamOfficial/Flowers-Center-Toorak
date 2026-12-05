import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261201071522 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" drop constraint if exists "florist_reservation_cart_id_unique";`);
    this.addSql(`alter table if exists "florist_reservation" drop constraint if exists "florist_reservation_rule_id_date_position_unique";`);
    this.addSql(`alter table if exists "florist_reservation" drop constraint if exists "florist_reservation_order_id_unique";`);
    this.addSql(`alter table if exists "florist_date_override" drop constraint if exists "florist_date_override_rule_id_date_unique";`);
    this.addSql(`create table if not exists "florist_date_override" ("id" text not null, "rule_id" text not null, "date" text not null, "closed" boolean not null, "slots" text[] null, "cutoff" text null, "capacity" integer null, "surcharge_cents" integer not null, "updated_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_date_override_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_date_override_deleted_at" ON "florist_date_override" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_date_override_rule_id_date_unique" ON "florist_date_override" ("rule_id", "date") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "florist_reservation" ("id" text not null, "cart_id" text not null, "order_id" text null, "rule_id" text not null, "date" text not null, "slot" text not null, "position" integer not null, "state" text check ("state" in ('held', 'payment_pending', 'booked', 'released', 'exception')) not null, "expires_at" timestamptz not null, "fingerprint" text not null, "quote" jsonb not null, "gift_message" text null, "anonymous_gift" boolean not null default false, "operation" text check ("operation" in ('preparing', 'ready', 'fulfilled', 'exception')) null, "updated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_reservation_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_reservation_order_id_unique" ON "florist_reservation" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_reservation_deleted_at" ON "florist_reservation" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_reservation_rule_id_date_position_unique" ON "florist_reservation" ("rule_id", "date", "position") WHERE state <> 'released' AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_reservation_cart_id_unique" ON "florist_reservation" ("cart_id") WHERE state <> 'released' AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_reservation_state_expires_at" ON "florist_reservation" ("state", "expires_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "florist_service_rule" ("id" text not null, "name" text not null, "method" text check ("method" in ('delivery', 'pickup')) not null, "location_id" text not null, "shipping_option_id" text not null, "enabled" boolean not null default false, "postcodes" text[] not null, "suburbs" text[] not null, "weekdays" text[] not null, "slots" text[] not null, "cutoff" text not null, "horizon_days" integer not null, "lead_minutes" integer not null, "capacity" integer not null, "slot_capacity" integer not null, "priority" integer not null, "fee_cents" integer not null, "minimum_cents" integer not null, "free_from_cents" integer null, "updated_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_service_rule_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_service_rule_deleted_at" ON "florist_service_rule" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_date_override" cascade;`);

    this.addSql(`drop table if exists "florist_reservation" cascade;`);

    this.addSql(`drop table if exists "florist_service_rule" cascade;`);
  }

}
