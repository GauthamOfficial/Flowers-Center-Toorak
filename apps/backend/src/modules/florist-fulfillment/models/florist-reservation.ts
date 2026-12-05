import { model } from "@medusajs/framework/utils"

export const FloristReservation = model.define("florist_reservation", {
  id: model.id({ prefix: "flhold" }).primaryKey(),
  cart_id: model.text(),
  order_id: model.text().unique().nullable(),
  rule_id: model.text(),
  date: model.text(),
  slot: model.text(),
  position: model.number(),
  state: model.enum(["held", "payment_pending", "booked", "released", "exception"]),
  expires_at: model.dateTime(),
  fingerprint: model.text(),
  quote: model.json(),
  gift_message: model.text().nullable(),
  delivery_details: model.json().nullable(),
  recovery: model.json().nullable(),
  schedule_history: model.json().nullable(),
  // Courier handoff and proof of delivery, recorded by staff from the calendar.
  handoff: model.json().nullable(),
  delivery_proof: model.json().nullable(),
  anonymous_gift: model.boolean().default(false),
  operation: model.enum(["preparing", "ready", "fulfilled", "exception"]).nullable(),
  updated_by: model.text().nullable(),
}).indexes([
  { on: ["rule_id", "date", "position"], unique: true, where: "state <> 'released'" },
  { on: ["cart_id"], unique: true, where: "state <> 'released'" },
  { on: ["state", "expires_at"] },
])
