import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { assertCartGrant, checkoutChannel } from "../../../../../../lib/florist-cart-grant"
import { readCheckoutCart } from "../../../../../../modules/florist-fulfillment/checkout"
import { listCheckoutPickupOptions } from "../../../../../../modules/florist-fulfillment/pickup"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const cart = await readCheckoutCart(req.scope, { id: req.params.id })
  if (!checkoutChannel() || cart.sales_channel_id !== checkoutChannel()) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Florist checkout is unavailable for this cart.")
  }
  assertCartGrant(cart.id, req.get("x-florist-cart-grant"))
  res.setHeader("Cache-Control", "no-store")
  res.json({ options: await listCheckoutPickupOptions(req.scope, cart) })
}
