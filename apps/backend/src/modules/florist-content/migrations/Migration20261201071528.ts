import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261201071528 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_page" drop constraint if exists "florist_page_handle_unique";`);
    this.addSql(`create table if not exists "florist_enquiry" ("id" text not null, "name" text not null, "email" text not null, "phone" text null, "service_handle" text not null, "event_date" text null, "message" text not null, "consent_at" timestamptz not null, "status" text check ("status" in ('new', 'in_progress', 'resolved', 'spam')) not null default 'new', "updated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_enquiry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_enquiry_deleted_at" ON "florist_enquiry" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_enquiry_email_created_at" ON "florist_enquiry" ("email", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_enquiry_status_created_at" ON "florist_enquiry" ("status", "created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "florist_page" ("id" text not null, "handle" text not null, "draft_id" text null, "published_id" text null, "published_at" timestamptz null, "published_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_page_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_page_handle_unique" ON "florist_page" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_page_deleted_at" ON "florist_page" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "florist_page_revision" ("id" text not null, "page_id" text not null, "document" jsonb not null, "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_page_revision_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_page_revision_deleted_at" ON "florist_page_revision" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_page_revision_page_id_created_at" ON "florist_page_revision" ("page_id", "created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_enquiry" cascade;`);

    this.addSql(`drop table if exists "florist_page" cascade;`);

    this.addSql(`drop table if exists "florist_page_revision" cascade;`);
  }

}
