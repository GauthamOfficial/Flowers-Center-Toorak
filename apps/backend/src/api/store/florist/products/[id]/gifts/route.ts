import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { checkoutChannel } from "../../../../../../lib/florist-cart-grant"
import { eligibleGiftVariants } from "../../../../../../modules/florist-catalogue/gift-groups"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const channels = (req as MedusaRequest & {
    publishable_key_context?: { sales_channel_ids?: string[] }
  }).publishable_key_context?.sales_channel_ids ?? []
  const channel = checkoutChannel()
  if (!channel || !channels.includes(channel)) {
    res.json({ gifts: [] })
    return
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [product] } = await query.graph({
    entity: "product", fields: ["id", "sales_channels.id"], filters: { id: req.params.id, status: "published" },
  })
  if (!product?.sales_channels?.some((entry) => entry?.id === channel)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found.")
  }
  res.setHeader("Cache-Control", "no-store")
  res.json({ gifts: await eligibleGiftVariants(req.scope, product.id, [channel]) })
}
