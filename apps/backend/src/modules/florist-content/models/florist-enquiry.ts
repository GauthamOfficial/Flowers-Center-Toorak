import { model } from "@medusajs/framework/utils"

export const FloristEnquiry = model.define("florist_enquiry", {
  id: model.id({ prefix: "flenq" }).primaryKey(),
  name: model.text(),
  email: model.text(),
  phone: model.text().nullable(),
  service_handle: model.text(),
  event_date: model.text().nullable(),
  message: model.text(),
  consent_at: model.dateTime(),
  status: model.enum(["new", "in_progress", "resolved", "spam"]).default("new"),
  updated_by: model.text().nullable(),
}).indexes([{ on: ["email", "created_at"] }, { on: ["status", "created_at"] }])
