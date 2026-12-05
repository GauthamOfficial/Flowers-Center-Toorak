import { model } from "@medusajs/framework/utils"

export const FloristProductProfile = model.define("florist_product_profile", {
  id: model.id({ prefix: "flprof" }).primaryKey(),
  product_id: model.text().unique(),
  flower_types: model.array(),
  occasions: model.array(),
  colours: model.array(),
  curated_groups: model.array(),
  care_instructions: model.text().nullable(),
  seasonal_substitution_notes: model.text().nullable(),
  lead_time_hours: model.number().nullable(),
  gift_variant_ids: model.array(),
  gift_only: model.boolean().default(false),
})
