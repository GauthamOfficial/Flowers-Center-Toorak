import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204110431 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_site_setting" drop constraint if exists "florist_site_setting_key_unique";`);
    this.addSql(`alter table if exists "florist_media_asset" drop constraint if exists "florist_media_asset_url_unique";`);
    this.addSql(`alter table if exists "florist_media_asset" drop constraint if exists "florist_media_asset_file_id_unique";`);
    this.addSql(`create table if not exists "florist_media_asset" ("id" text not null, "file_id" text not null, "url" text not null, "filename" text not null, "alt" text not null, "width" integer not null, "height" integer not null, "size" integer not null, "mime_type" text not null, "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_media_asset_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_media_asset_file_id_unique" ON "florist_media_asset" ("file_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_media_asset_url_unique" ON "florist_media_asset" ("url") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_media_asset_deleted_at" ON "florist_media_asset" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_media_asset_created_at" ON "florist_media_asset" ("created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "florist_site_setting" ("id" text not null, "key" text not null, "value" jsonb not null, "updated_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_site_setting_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_site_setting_key_unique" ON "florist_site_setting" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_site_setting_deleted_at" ON "florist_site_setting" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_media_asset" cascade;`);

    this.addSql(`drop table if exists "florist_site_setting" cascade;`);
  }

}
