import { model } from "@medusajs/framework/utils"

export const FloristServiceRule = model.define("florist_service_rule", {
  id: model.id({ prefix: "flrule" }).primaryKey(),
  name: model.text(),
  method: model.enum(["delivery", "pickup"]),
  location_id: model.text(),
  shipping_option_id: model.text(),
  enabled: model.boolean().default(false),
  postcodes: model.array(),
  suburbs: model.array(),
  weekdays: model.array(),
  slots: model.array(),
  cutoff: model.text(),
  horizon_days: model.number(),
  lead_minutes: model.number(),
  capacity: model.number(),
  slot_capacity: model.number(),
  priority: model.number(),
  fee_cents: model.number(),
  minimum_cents: model.number(),
  free_from_cents: model.number().nullable(),
  updated_by: model.text(),
})
