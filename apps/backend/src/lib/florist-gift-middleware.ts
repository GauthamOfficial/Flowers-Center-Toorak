import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { giftLink, hasGiftMetadata } from "../modules/florist-catalogue/gift-groups"
import { assertCartGrant, checkoutChannel } from "./florist-cart-grant"

export function reserveGiftMetadata(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const body = req.body as { metadata?: unknown; items?: { metadata?: unknown }[] } | undefined
  if (hasGiftMetadata(body?.metadata) ||
      Array.isArray(body?.items) && body.items.some((item) => hasGiftMetadata(item?.metadata))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Use the florist checkout to add linked gifts.")
  }
  next()
}

export async function protectGiftLine(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  if (!checkoutChannel()) return next()
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({
    entity: "cart", fields: ["id", "items.id", "items.metadata"], filters: { id: req.params.id },
  })
  const item = cart?.items?.find((line) => line?.id === req.params.line_id)
  const link = item && giftLink(item)
  if (link) {
    assertCartGrant(req.params.id, req.get("x-florist-cart-grant"))
    if (req.method === "DELETE" && link.role === "bouquet" &&
        cart.items?.some((line) => line && line.id !== item.id && giftLink(line)?.group === link.group)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "Remove the bouquet and its linked gifts together.")
    }
  }
  next()
}
