import { model } from "@medusajs/framework/utils"

/** Store-wide settings edited in Admin, such as contact details and navigation. */
export const FloristSiteSetting = model.define("florist_site_setting", {
  id: model.id({ prefix: "flset" }).primaryKey(),
  key: model.text().unique(),
  value: model.json(),
  updated_by: model.text(),
})
