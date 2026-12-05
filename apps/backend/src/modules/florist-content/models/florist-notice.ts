import { model } from "@medusajs/framework/utils"

export const FloristNotice = model.define("florist_notice", {
  id: model.id({ prefix: "flmail" }).primaryKey(),
  event_key: model.text().unique(),
  kind: model.enum(["order_confirmed", "order_ready", "order_fulfilled", "booking_rescheduled", "enquiry_received", "newsletter_confirm"]),
  reference: model.text(),
  status: model.enum(["queued", "sent", "needs_review"]).default("queued"),
  attempts: model.number().default(0),
  next_attempt_at: model.dateTime(),
  first_attempt_at: model.dateTime().nullable(),
  sent_at: model.dateTime().nullable(),
  error_category: model.text().nullable(),
}).indexes([{ on: ["status", "next_attempt_at"] }])
