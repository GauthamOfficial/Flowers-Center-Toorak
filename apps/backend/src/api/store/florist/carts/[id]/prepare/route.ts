import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { assertCartGrant, checkoutChannel } from "../../../../../../lib/florist-cart-grant"
import { readCheckoutCart } from "../../../../../../modules/florist-fulfillment/checkout"
import { prepareFloristCheckoutWorkflow, type PrepareInput } from "../../../../../../workflows/prepare-florist-checkout"

export const POST = async (req: MedusaRequest<Omit<PrepareInput, "cart_id">>, res: MedusaResponse) => {
  const cart = await readCheckoutCart(req.scope, { id: req.params.id })
  if (!checkoutChannel() || cart.sales_channel_id !== checkoutChannel()) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Florist checkout is unavailable for this cart.")
  }
  assertCartGrant(cart.id, req.get("x-florist-cart-grant"))
  const { result } = await prepareFloristCheckoutWorkflow(req.scope).run({
    input: { ...req.validatedBody, cart_id: cart.id },
  })
  res.setHeader("Cache-Control", "no-store")
  res.json({ reservation: { id: result.id, expires_at: result.expires_at, quote: result.quote } })
}
