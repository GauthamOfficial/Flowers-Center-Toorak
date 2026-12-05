import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { assertCartGrant, checkoutChannel } from "../../../../../../lib/florist-cart-grant"
import { readCheckoutCart, requirePreparedCart } from "../../../../../../modules/florist-fulfillment/checkout"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  assertCartGrant(req.params.id, req.get("x-florist-cart-grant"))
  const cart = await readCheckoutCart(req.scope, { id: req.params.id })
  if (cart.sales_channel_id !== checkoutChannel()) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Florist checkout is unavailable for this cart.")
  }
  const hold = await requirePreparedCart(req.scope, cart)
  res.setHeader("Cache-Control", "no-store")
  res.json({ booking: {
    date: hold.date, slot: hold.slot, method: hold.quote.method,
    gift_message: hold.gift_message, anonymous_gift: hold.anonymous_gift,
    delivery_details: hold.delivery_details,
  } })
}
