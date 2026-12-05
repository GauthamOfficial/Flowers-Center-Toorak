import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { availability } from "../../../../modules/florist-fulfillment/checkout"
import type { DeliveryRequest } from "../../../../modules/florist-fulfillment/rules"

export const POST = async (req: MedusaRequest<DeliveryRequest>, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  res.json({ quote: await availability(req.scope, req.validatedBody) })
}
