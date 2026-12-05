import { model } from "@medusajs/framework/utils"

export const FloristReview = model.define("florist_review", {
  id: model.id({ prefix: "flreview" }).primaryKey(),
  order_item_id: model.text().unique(),
  product_id: model.text(),
  customer_id: model.text(),
  rating: model.number(),
  title: model.text(),
  body: model.text(),
  status: model.enum(["pending", "published", "rejected"]).default("pending"),
  moderated_by: model.text().nullable(),
}).indexes([{ on: ["product_id", "status", "created_at"] }])
