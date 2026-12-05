import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { assertCartGrant } from "../../../../../../lib/florist-cart-grant"
import { addFloristGiftItemsWorkflow } from "../../../../../../workflows/florist-gift-items"

type GiftInput = { group_id: string; variant_id: string; quantity: number; gift_variant_ids: string[] }

export const POST = async (req: MedusaRequest<GiftInput>, res: MedusaResponse) => {
  assertCartGrant(req.params.id, req.get("x-florist-cart-grant"))
  await addFloristGiftItemsWorkflow(req.scope).run({ input: { ...req.validatedBody, cart_id: req.params.id } })
  res.setHeader("Cache-Control", "no-store")
  res.json({ applied: true })
}
