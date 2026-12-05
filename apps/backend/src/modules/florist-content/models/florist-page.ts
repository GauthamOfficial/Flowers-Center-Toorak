import { model } from "@medusajs/framework/utils"

export const FloristPage = model.define("florist_page", {
  id: model.id({ prefix: "flpage" }).primaryKey(),
  handle: model.text().unique(),
  draft_id: model.text().nullable(),
  published_id: model.text().nullable(),
  published_at: model.dateTime().nullable(),
  published_by: model.text().nullable(),
})
