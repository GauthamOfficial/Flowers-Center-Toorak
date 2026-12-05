import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { auditService } from "../../../../modules/florist-audit/record"

const filters = z.strictObject({
  entity: z.string().regex(/^[a-z_]+$/).max(40).optional(),
  entity_id: z.string().max(80).optional(),
  action: z.string().regex(/^[a-z_.]+$/).max(60).optional(),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const parsed = filters.safeParse(req.query)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Check the audit filters.")
  }
  const { offset, limit, ...where } = parsed.data
  const [events, count] = await auditService(req.scope).listAndCountFloristAuditEvents(
    Object.fromEntries(Object.entries(where).filter(([, value]) => value !== undefined)),
    { skip: offset, take: limit, order: { created_at: "DESC" } }
  )
  res.setHeader("Cache-Control", "no-store")
  res.json({ events, count, offset, limit })
}
