import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204091751 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_redirect" drop constraint if exists "florist_redirect_source_path_unique";`);
    this.addSql(`alter table if exists "florist_handle_record" drop constraint if exists "florist_handle_record_entity_entity_id_unique";`);
    this.addSql(`create table if not exists "florist_handle_record" ("id" text not null, "entity" text check ("entity" in ('product', 'collection')) not null, "entity_id" text not null, "handle" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_handle_record_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_handle_record_deleted_at" ON "florist_handle_record" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_handle_record_entity_entity_id_unique" ON "florist_handle_record" ("entity", "entity_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "florist_redirect" ("id" text not null, "source_path" text not null, "target_path" text not null, "enabled" boolean not null default true, "origin" text check ("origin" in ('manual', 'handle_change')) not null default 'manual', "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_redirect_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_redirect_source_path_unique" ON "florist_redirect" ("source_path") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_redirect_deleted_at" ON "florist_redirect" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_redirect_target_path" ON "florist_redirect" ("target_path") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "florist_notice" drop constraint if exists "florist_notice_kind_check";`);

    this.addSql(`alter table if exists "florist_notice" add constraint "florist_notice_kind_check" check("kind" in ('order_confirmed', 'order_ready', 'order_fulfilled', 'booking_rescheduled', 'enquiry_received', 'newsletter_confirm'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_handle_record" cascade;`);

    this.addSql(`drop table if exists "florist_redirect" cascade;`);

    this.addSql(`alter table if exists "florist_notice" drop constraint if exists "florist_notice_kind_check";`);

    this.addSql(`alter table if exists "florist_notice" add constraint "florist_notice_kind_check" check("kind" in ('order_confirmed', 'order_ready', 'order_fulfilled', 'enquiry_received', 'newsletter_confirm'));`);
  }

}
