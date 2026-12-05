import type { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { trackCatalogueHandle } from "../modules/florist-content/redirects"

// Records current product and collection handles once, so the first rename after
// this release also produces a redirect. Recording an unchanged handle is a no-op.
export default async function floristHandleBackfill({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  for (const [entity, graph] of [["product", "product"], ["collection", "product_collection"]] as const) {
    for (let skip = 0; ; skip += 500) {
      const { data } = await query.graph({
        entity: graph, fields: ["id", "handle"], pagination: { skip, take: 500, order: { id: "ASC" } },
      })
      for (const record of data) {
        await trackCatalogueHandle(container, entity, record.id, record.handle)
      }
      if (data.length < 500) break
    }
  }
}
