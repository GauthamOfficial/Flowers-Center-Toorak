import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { assertCartGrant, checkoutChannel } from "../../../../../../lib/florist-cart-grant"
import { readCheckoutCart, reviewCartQuote, type CartQuoteInput } from "../../../../../../modules/florist-fulfillment/checkout"

export const POST = async (req: MedusaRequest<CartQuoteInput>, res: MedusaResponse) => {
  const cart = await readCheckoutCart(req.scope, { id: req.params.id })
  if (!checkoutChannel() || cart.sales_channel_id !== checkoutChannel()) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Florist checkout is unavailable for this cart.")
  }
  assertCartGrant(cart.id, req.get("x-florist-cart-grant"))
  const quote = await reviewCartQuote(req.scope, cart, req.validatedBody)
  res.setHeader("Cache-Control", "no-store")
  res.json({ quote })
}
