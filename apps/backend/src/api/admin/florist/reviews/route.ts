import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { contentService } from "../../../../modules/florist-content/documents"
import { recordAudit } from "../../../../modules/florist-audit/record"

const status = z.enum(["pending", "published", "rejected"])
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const filter = status.safeParse(req.query.status)
  const [reviews, count] = await contentService(req.scope).listAndCountFloristReviews(
    { status: filter.success ? filter.data : "pending" },
    { take: 50, order: { created_at: "DESC" } }
  )
  res.setHeader("Cache-Control", "no-store")
  res.json({ count, reviews })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const input = z.strictObject({ id: z.string().min(1).max(80), status }).safeParse(req.body)
  if (!input.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose a valid moderation status.")
  }
  const service = contentService(req.scope)
  const previous = await service.retrieveFloristReview(input.data.id)
  const review = await service.updateFloristReviews({
    ...input.data, moderated_by: req.auth_context.actor_id,
  })
  await recordAudit(req.scope, {
    actor_id: req.auth_context.actor_id, action: "review.moderated", entity: "florist_review",
    entity_id: review.id, before: { status: previous.status }, after: { status: review.status },
  })
  res.json({ review })
}
