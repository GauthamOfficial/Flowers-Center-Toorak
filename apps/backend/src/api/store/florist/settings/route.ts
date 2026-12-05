import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readSiteSettings } from "../../../../modules/florist-content/settings"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { settings } = await readSiteSettings(req.scope)
  res.setHeader("Cache-Control", "public, max-age=60")
  res.json({ settings })
}
