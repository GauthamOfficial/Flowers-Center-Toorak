import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204091752 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" add column if not exists "schedule_history" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" drop column if exists "schedule_history";`);
  }

}
