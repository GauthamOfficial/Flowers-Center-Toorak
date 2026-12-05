import { model } from "@medusajs/framework/utils"

// Derived best-seller ranking. Native orders remain the source of truth; the
// refresh job rebuilds these rows, so they hold no data that cannot be recomputed.
export const FloristProductSales = model.define("florist_product_sales", {
  id: model.id({ prefix: "flsales" }).primaryKey(),
  product_id: model.text().unique(),
  units: model.number(),
  window_days: model.number(),
  computed_at: model.dateTime(),
})
