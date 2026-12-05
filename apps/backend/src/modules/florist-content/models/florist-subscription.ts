import { model } from "@medusajs/framework/utils"

export const FloristSubscription = model.define("florist_subscription", {
  id: model.id({ prefix: "flsub" }).primaryKey(),
  email: model.text(),
  terms_version: model.text(),
  source: model.text(),
  status: model.enum(["pending", "confirmed", "unsubscribed", "superseded"]).default("pending"),
  requested_at: model.dateTime(),
  confirmed_at: model.dateTime().nullable(),
  unsubscribed_at: model.dateTime().nullable(),
}).indexes([
  { on: ["email"], unique: true, where: "status in ('pending', 'confirmed')" },
  { on: ["email", "requested_at"] },
])
