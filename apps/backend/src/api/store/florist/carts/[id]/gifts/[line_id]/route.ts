import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { assertCartGrant } from "../../../../../../../lib/florist-cart-grant"
import { removeFloristGiftItemsWorkflow } from "../../../../../../../workflows/florist-gift-items"

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  assertCartGrant(req.params.id, req.get("x-florist-cart-grant"))
  const { result } = await removeFloristGiftItemsWorkflow(req.scope).run({
    input: { cart_id: req.params.id, line_id: req.params.line_id },
  })
  res.setHeader("Cache-Control", "no-store")
  res.json(result)
}
