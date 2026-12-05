import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { contentService } from "../../../../../modules/florist-content/documents"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const channels = (req as MedusaRequest & {
    publishable_key_context?: { sales_channel_ids?: string[] }
  }).publishable_key_context?.sales_channel_ids ?? []
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [product] } = await query.graph({
    entity: "product", fields: ["id", "sales_channels.id"],
    filters: { id: req.params.id, status: "published" },
  })
  if (!product?.sales_channels?.some((channel) => channel && channels.includes(channel.id))) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found.")
  }
  const service = contentService(req.scope)
  const filters = { product_id: product.id, status: "published" as const }
  const [reviews, count] = await service.listAndCountFloristReviews(
    filters,
    { take: 12, order: { created_at: "DESC" } }
  )
  const ratings = count ? await Promise.all([1, 2, 3, 4, 5].map(async (rating) => {
    const [, total] = await service.listAndCountFloristReviews({ ...filters, rating }, { take: 1 })
    return rating * total
  })) : []
  res.setHeader("Cache-Control", "public, max-age=30")
  res.json({ count, rating: count ? Number((ratings.reduce((sum, weighted) => sum + weighted, 0) / count).toFixed(1)) : null,
    reviews: reviews.map(({ rating, title, body, created_at }) => ({
    rating, title, body, created_at, verified_purchase: true,
  })) })
}
