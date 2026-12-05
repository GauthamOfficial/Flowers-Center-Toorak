import { model } from "@medusajs/framework/utils"

export const FloristDateOverride = model.define("florist_date_override", {
  id: model.id({ prefix: "flovr" }).primaryKey(),
  rule_id: model.text(),
  date: model.text(),
  closed: model.boolean(),
  slots: model.array().nullable(),
  cutoff: model.text().nullable(),
  capacity: model.number().nullable(),
  surcharge_cents: model.number(),
  updated_by: model.text(),
}).indexes([{ on: ["rule_id", "date"], unique: true }])
