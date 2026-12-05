import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordAudit } from "../../../../../modules/florist-audit/record"
import { contentService } from "../../../../../modules/florist-content/documents"
import { deleteMedia, mediaReferences } from "../../../../../modules/florist-content/media"

const id = z.string().regex(/^flmed_[a-z0-9]+$/i).max(64)
const update = z.strictObject({ alt: z.string().trim().min(1).max(200) })

const assetId = (req: AuthenticatedMedusaRequest) => {
  const parsed = id.safeParse(req.params.id)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid media id.")
  }
  return parsed.data
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const media = await contentService(req.scope).retrieveFloristMediaAsset(assetId(req))
  res.setHeader("Cache-Control", "no-store")
  res.json({ media, used_on: await mediaReferences(req.scope, media.url) })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const input = update.safeParse(req.body)
  if (!input.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Describe the image in 1 to 200 characters.")
  }
  const service = contentService(req.scope)
  const before = await service.retrieveFloristMediaAsset(assetId(req))
  const media = await service.updateFloristMediaAssets({ id: before.id, alt: input.data.alt })
  await recordAudit(req.scope, {
    actor_id: req.auth_context.actor_id, action: "media.updated", entity: "florist_media_asset", entity_id: media.id,
    before: { alt: before.alt }, after: { alt: media.alt },
  })
  res.json({ media })
}

export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const media = await deleteMedia(req.scope, assetId(req))
  await recordAudit(req.scope, {
    actor_id: req.auth_context.actor_id, action: "media.deleted", entity: "florist_media_asset", entity_id: media.id,
    before: { url: media.url, alt: media.alt },
  })
  res.json({ id: media.id, deleted: true })
}
