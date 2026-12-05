import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordAudit } from "../../../../modules/florist-audit/record"
import { siteSettings } from "../../../../modules/florist-content/schema"
import { readSiteSettings, saveSiteSettings } from "../../../../modules/florist-content/settings"

const mutation = z.strictObject({ expected: z.string().max(40).nullable(), settings: siteSettings })

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const { settings, updated_at } = await readSiteSettings(req.scope)
  res.setHeader("Cache-Control", "no-store")
  res.json({ settings, updated_at: updated_at ? new Date(updated_at).toISOString() : null })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const input = mutation.safeParse(req.body)
  if (!input.success) {
    const issue = input.error.issues[0]
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `${issue.path.join(" › ") || "Settings"}: ${issue.message}`)
  }
  const actor = req.auth_context.actor_id
  const { before, after, saved } = await saveSiteSettings(req.scope, { ...input.data, actor })
  await recordAudit(req.scope, {
    actor_id: actor, action: "settings.saved", entity: "florist_site_setting", entity_id: saved.id, before, after,
  })
  res.json({ settings: after, updated_at: new Date(saved.updated_at).toISOString() })
}
