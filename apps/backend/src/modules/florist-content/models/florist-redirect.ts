import { model } from "@medusajs/framework/utils"

export const FloristRedirect = model.define("florist_redirect", {
  id: model.id({ prefix: "flredir" }).primaryKey(),
  source_path: model.text().unique(),
  target_path: model.text(),
  enabled: model.boolean().default(true),
  origin: model.enum(["manual", "handle_change"]).default("manual"),
  created_by: model.text(),
}).indexes([{ on: ["target_path"] }])
