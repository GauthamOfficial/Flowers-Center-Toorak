import type { MedusaContainer } from "@medusajs/framework/types"
import { FLORIST_CONTENT } from "."
import type FloristContentService from "./service"
import { contentDocument } from "./schema"

export const contentService = (scope: MedusaContainer) =>
  scope.resolve<FloristContentService>(FLORIST_CONTENT)

export async function publishedDocument(scope: MedusaContainer, handle: string) {
  const service = contentService(scope)
  const [page] = await service.listFloristPages({ handle })
  if (!page?.published_id || !page.published_at) {
    return null
  }
  const [revision] = await service.listFloristPageRevisions({
    id: page.published_id, page_id: page.id,
  })
  if (!revision) {
    return null
  }
  return {
    handle,
    published_at: page.published_at,
    document: contentDocument.parse(revision.document),
  }
}
