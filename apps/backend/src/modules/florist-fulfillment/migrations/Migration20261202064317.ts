import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202064317 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" add column if not exists "recovery" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" drop column if exists "recovery";`);
  }

}
