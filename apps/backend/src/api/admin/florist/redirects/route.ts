import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordAudit } from "../../../../modules/florist-audit/record"
import { contentService } from "../../../../modules/florist-content/documents"
import { redirectPath, saveRedirect } from "../../../../modules/florist-content/redirects"

const mutation = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("save"), source_path: redirectPath, target_path: redirectPath }),
  z.strictObject({ action: z.literal("disable"), source_path: redirectPath }),
])

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const offset = z.coerce.number().int().min(0).max(100_000).safeParse(req.query.offset ?? 0)
  if (!offset.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid page offset.")
  }
  const [redirects, count] = await contentService(req.scope).listAndCountFloristRedirects(
    { enabled: true }, { skip: offset.data, take: 50, order: { source_path: "ASC" } }
  )
  res.setHeader("Cache-Control", "no-store")
  res.json({ redirects, count })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const input = mutation.safeParse(req.body)
  if (!input.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, input.error.issues[0].message)
  }
  const actor = req.auth_context.actor_id
  const redirect = input.data.action === "save"
    ? await saveRedirect(req.scope, {
        source: input.data.source_path, target: input.data.target_path, actor, origin: "manual",
      })
    : await saveRedirect(req.scope, {
        source: input.data.source_path, target: input.data.source_path, actor, origin: "manual", enabled: false,
      })
  await recordAudit(req.scope, {
    actor_id: actor, action: input.data.action === "save" ? "redirect.saved" : "redirect.disabled",
    entity: "florist_redirect", entity_id: redirect.id,
    after: { source_path: redirect.source_path, target_path: redirect.target_path, enabled: redirect.enabled },
  })
  res.json({ redirect })
}
