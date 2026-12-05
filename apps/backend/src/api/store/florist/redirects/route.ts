import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { contentService } from "../../../../modules/florist-content/documents"
import { redirectPath } from "../../../../modules/florist-content/redirects"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const path = redirectPath.safeParse(req.query.path)
  if (!path.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter a storefront path.")
  }
  const [redirect] = await contentService(req.scope).listFloristRedirects(
    { source_path: path.data, enabled: true }, { take: 1, select: ["source_path", "target_path"] }
  )
  if (!redirect) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No redirect for this path.")
  }
  res.setHeader("Cache-Control", "public, max-age=60")
  res.json({ redirect: { source_path: redirect.source_path, target_path: redirect.target_path } })
}
