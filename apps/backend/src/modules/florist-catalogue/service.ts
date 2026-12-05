import { MedusaService } from "@medusajs/framework/utils"
import { FloristProductProfile } from "./models/florist-product-profile"
import { FloristProductSales } from "./models/florist-product-sales"

export default class FloristCatalogueService extends MedusaService({
  FloristProductProfile,
  FloristProductSales,
}) {}
