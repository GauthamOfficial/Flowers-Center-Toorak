import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { contentService } from "../../../../modules/florist-content/documents"
import { contentDocument } from "../../../../modules/florist-content/schema"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const service = contentService(req.scope)
  const pages = await service.listFloristPages({
    published_at: { $ne: null },
  }, { take: 100, order: { published_at: "DESC" } })
  const ids = pages.flatMap((page) => page.published_id ? [page.published_id] : [])
  const revisions = ids.length ? await service.listFloristPageRevisions({ id: ids }) : []
  const byId = new Map(revisions.map((revision) => [revision.id, revision]))
  const items = pages.flatMap((page) => {
    const revision = page.published_id && byId.get(page.published_id)
    if (!revision || revision.page_id !== page.id || page.handle === "home") {
      return []
    }
    const { title, description, kind, indexable } = contentDocument.parse(revision.document)
    return [{ handle: page.handle, title, description, kind, indexable, published_at: page.published_at }]
  })
  res.setHeader("Cache-Control", "public, max-age=30")
  res.json({ items })
}
