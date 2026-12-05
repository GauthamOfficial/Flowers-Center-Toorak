import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import FloristCatalogueModule from "../modules/florist-catalogue"

export default defineLink(
  { linkable: ProductModule.linkable.product, field: "id" },
  {
    ...FloristCatalogueModule.linkable.floristProductProfile.id,
    primaryKey: "product_id",
  },
  { readOnly: true }
)
