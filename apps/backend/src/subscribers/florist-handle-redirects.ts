import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { trackCatalogueHandle } from "../modules/florist-content/redirects"

export default async function floristHandleRedirects({ event, container }: SubscriberArgs<{ id: string }>) {
  const entity = event.name.startsWith("product-collection.") ? "collection" : "product"
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [record] } = await query.graph({
    entity: entity === "collection" ? "product_collection" : "product",
    fields: ["id", "handle"],
    filters: { id: event.data.id },
  })
  if (record) {
    await trackCatalogueHandle(container, entity, record.id, record.handle)
  }
}

export const config: SubscriberConfig = {
  event: ["product.created", "product.updated", "product-collection.created", "product-collection.updated"],
}
