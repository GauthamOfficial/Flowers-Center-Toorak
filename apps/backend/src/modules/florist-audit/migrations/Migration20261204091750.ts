import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204091750 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "florist_audit_event" ("id" text not null, "actor_id" text not null, "action" text not null, "entity" text not null, "entity_id" text not null, "reason" text null, "changes" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "florist_audit_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_audit_event_deleted_at" ON "florist_audit_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_audit_event_entity_entity_id" ON "florist_audit_event" ("entity", "entity_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_audit_event_action" ON "florist_audit_event" ("action") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_florist_audit_event_created_at" ON "florist_audit_event" ("created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "florist_audit_event" cascade;`);
  }

}
