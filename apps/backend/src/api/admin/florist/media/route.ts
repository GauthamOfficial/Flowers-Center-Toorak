import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordAudit } from "../../../../modules/florist-audit/record"
import { contentService } from "../../../../modules/florist-content/documents"
import { registerMedia } from "../../../../modules/florist-content/media"

const filters = z.strictObject({
  q: z.string().trim().max(80).optional(),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(48),
})
const registration = z.strictObject({
  files: z.array(z.strictObject({ id: z.string().min(1).max(400), url: z.string().min(1).max(800) })).min(1).max(20),
  alt: z.string().trim().min(1).max(200),
})

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const query = filters.safeParse(req.query)
  if (!query.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Check the search and page values.")
  }
  const { q, offset, limit } = query.data
  const [media, count] = await contentService(req.scope).listAndCountFloristMediaAssets(
    q ? { q } : {}, { skip: offset, take: limit, order: { created_at: "DESC" } }
  )
  res.setHeader("Cache-Control", "no-store")
  res.json({ media, count, offset, limit })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const input = registration.safeParse(req.body)
  if (!input.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Upload at least one image and describe it for screen readers.")
  }
  const actor = req.auth_context.actor_id
  const media = await registerMedia(req.scope, { ...input.data, actor })
  for (const asset of media) {
    await recordAudit(req.scope, {
      actor_id: actor, action: "media.uploaded", entity: "florist_media_asset", entity_id: asset.id,
      after: { url: asset.url, alt: asset.alt, width: asset.width, height: asset.height, size: asset.size },
    })
  }
  res.status(201).json({ media })
}
