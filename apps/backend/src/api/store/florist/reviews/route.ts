import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MathBN, MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { contentService } from "../../../../modules/florist-content/documents"

const review = z.strictObject({
  order_id: z.string().regex(/^order_[a-z0-9]+$/i).max(80),
  order_item_id: z.string().min(1).max(80),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(1).max(100),
  body: z.string().trim().min(10).max(2000),
})

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const input = review.safeParse(req.body)
  const customer = req.auth_context.actor_id
  if (!input.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter a rating and review.")
  }
  const { order_id, order_item_id, ...details } = input.data
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [order] } = await query.graph({
    entity: "order",
    fields: ["id", "status", "customer_id", "items.id", "items.product_id",
      "payment_collections.captured_amount"],
    filters: { id: order_id, customer_id: customer },
  })
  const line = order?.items?.find((item) => item?.id === order_item_id)
  if (!line?.product_id || order?.status === "canceled" ||
      !order?.payment_collections?.some((collection) => MathBN.gt(collection?.captured_amount ?? 0, 0))) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Eligible purchase not found.")
  }
  const service = contentService(req.scope)
  if ((await service.listFloristReviews({ order_item_id })).length) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "A review has already been submitted for this purchase.")
  }
  await service.createFloristReviews({
    ...details, customer_id: customer, product_id: line.product_id, order_item_id,
  })
  res.status(202).json({ status: "pending" })
}
