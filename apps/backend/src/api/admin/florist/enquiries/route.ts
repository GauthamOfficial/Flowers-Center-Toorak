import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { contentService } from "../../../../modules/florist-content/documents"
import { recordAudit } from "../../../../modules/florist-audit/record"

const status = z.enum(["new", "in_progress", "resolved", "spam"])

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const selected = status.safeParse(req.query.status)
  const page = z.coerce.number().int().min(0).max(10000).safeParse(req.query.offset ?? 0)
  if (!page.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid page offset.")
  }
  const [enquiries, count] = await contentService(req.scope).listAndCountFloristEnquiries(
    selected.success ? { status: selected.data } : {},
    { skip: page.data, take: 30, order: { created_at: "DESC" } }
  )
  res.setHeader("Cache-Control", "no-store")
  res.json({ enquiries, count })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const input = z.strictObject({ id: z.string().max(80), status }).safeParse(req.body)
  if (!input.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid enquiry status.")
  }
  const service = contentService(req.scope)
  const previous = await service.retrieveFloristEnquiry(input.data.id)
  const enquiry = await service.updateFloristEnquiries({
    ...input.data, updated_by: req.auth_context.actor_id,
  })
  await recordAudit(req.scope, {
    actor_id: req.auth_context.actor_id, action: "enquiry.status_changed", entity: "florist_enquiry",
    entity_id: enquiry.id, before: { status: previous.status }, after: { status: enquiry.status },
  })
  res.json({ enquiry })
}
