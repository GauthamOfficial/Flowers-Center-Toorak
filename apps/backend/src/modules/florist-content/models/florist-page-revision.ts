import { model } from "@medusajs/framework/utils"

export const FloristPageRevision = model.define("florist_page_revision", {
  id: model.id({ prefix: "flrev" }).primaryKey(),
  page_id: model.text(),
  document: model.json(),
  created_by: model.text(),
}).indexes([{ on: ["page_id", "created_at"] }])
