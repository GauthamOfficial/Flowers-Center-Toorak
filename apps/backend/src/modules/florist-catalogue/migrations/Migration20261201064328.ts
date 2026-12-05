import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261201064328 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_product_profile" drop constraint if exists "florist_product_profile_product_id_unique";`);
    this.addSql(`create table if not exists "florist_product_profile" ("id" text not null, "product_id" text not null, "flower_types" text[] not null, "occasions" text[] not null, "colours" text[] not null, "curated_groups" text[] not null, "care_instructions" text null, "seasonal_substitution_notes" text null, "lead_time_hours" integer null, "gift_variant_ids" text[] not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_product_profile_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_florist_product_profile_product_id_unique" ON "florist_product_profile" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_product_profile_deleted_at" ON "florist_product_profile" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_product_profile" cascade;`);
  }

}
