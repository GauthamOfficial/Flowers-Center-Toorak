import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202064049 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "florist_product_profile" add column if not exists "gift_only" boolean not null default false;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "florist_product_profile" drop column if exists "gift_only";`);
  }

}
