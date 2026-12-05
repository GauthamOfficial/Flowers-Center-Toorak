import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202053451 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_review" drop constraint if exists "florist_review_order_item_id_unique";`);
    this.addSql(`alter table if exists "florist_notice" drop constraint if exists "florist_notice_event_key_unique";`);
    this.addSql(`create table if not exists "florist_notice" ("id" text not null, "event_key" text not null, "kind" text check ("kind" in ('order_confirmed', 'order_ready', 'order_fulfilled', 'enquiry_received')) not null, "reference" text not null, "status" text check ("status" in ('queued', 'sent', 'needs_review')) not null default 'queued', "attempts" integer not null default 0, "next_attempt_at" timestamptz not null, "first_attempt_at" timestamptz null, "sent_at" timestamptz null, "error_category" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_notice_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_notice_event_key_unique" ON "florist_notice" ("event_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_notice_deleted_at" ON "florist_notice" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_notice_status_next_attempt_at" ON "florist_notice" ("status", "next_attempt_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "florist_review" ("id" text not null, "order_item_id" text not null, "product_id" text not null, "customer_id" text not null, "rating" integer not null, "title" text not null, "body" text not null, "status" text check ("status" in ('pending', 'published', 'rejected')) not null default 'pending', "moderated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_review_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_review_order_item_id_unique" ON "florist_review" ("order_item_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_review_deleted_at" ON "florist_review" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_review_product_id_status_created_at" ON "florist_review" ("product_id", "status", "created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_notice" cascade;`);

    this.addSql(`drop table if exists "florist_review" cascade;`);
  }

}
