import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202112816 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_subscription" drop constraint if exists "florist_subscription_email_unique";`);
    this.addSql(`create table if not exists "florist_subscription" ("id" text not null, "email" text not null, "terms_version" text not null, "source" text not null, "status" text check ("status" in ('pending', 'confirmed', 'unsubscribed', 'superseded')) not null default 'pending', "requested_at" timestamptz not null, "confirmed_at" timestamptz null, "unsubscribed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_subscription_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_subscription_deleted_at" ON "florist_subscription" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_subscription_email_unique" ON "florist_subscription" ("email") WHERE status in ('pending', 'confirmed') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_subscription_email_requested_at" ON "florist_subscription" ("email", "requested_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "florist_notice" drop constraint if exists "florist_notice_kind_check";`);

    this.addSql(`alter table if exists "florist_notice" add constraint "florist_notice_kind_check" check("kind" in ('order_confirmed', 'order_ready', 'order_fulfilled', 'enquiry_received', 'newsletter_confirm'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_subscription" cascade;`);

    this.addSql(`alter table if exists "florist_notice" drop constraint if exists "florist_notice_kind_check";`);

    this.addSql(`alter table if exists "florist_notice" add constraint "florist_notice_kind_check" check("kind" in ('order_confirmed', 'order_ready', 'order_fulfilled', 'enquiry_received'));`);
  }

}
