import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202063828 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" add column if not exists "delivery_details" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "florist_reservation" drop column if exists "delivery_details";`);
  }

}
