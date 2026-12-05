import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261205064905 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" add column if not exists "handoff" jsonb null, add column if not exists "delivery_proof" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" drop column if exists "handoff", drop column if exists "delivery_proof";`);
  }

}
