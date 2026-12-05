import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { publishedDocument } from "../../../../../modules/florist-content/documents"
import { contentHandle } from "../../../../../modules/florist-content/schema"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const handle = contentHandle.safeParse(req.params.handle)
  const page = handle.success ? await publishedDocument(req.scope, handle.data) : null
  if (!page) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Page not found.")
  }
  res.setHeader("Cache-Control", "public, max-age=30")
  res.json({ page })
}
