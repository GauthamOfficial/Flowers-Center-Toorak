import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { FLORIST_RATE_PROVIDER_ID } from "../florist-rate/provider-id"
import type { CheckoutCart } from "./checkout"
import { FLORIST_FULFILLMENT } from "."
import type FloristFulfillmentService from "./service"

export async function listCheckoutPickupOptions(scope: MedusaContainer, cart: CheckoutCart) {
  const service = scope.resolve<FloristFulfillmentService>(FLORIST_FULFILLMENT)
  const rules = await service.listFloristServiceRules({ enabled: true, method: "pickup" })
  if (!rules.length) return []
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: locations }, { data: options }] = await Promise.all([
    query.graph({
      entity: "stock_location",
      fields: ["id", "name", "address.*", "sales_channels.id", "fulfillment_sets.id"],
      filters: { id: [...new Set(rules.map((rule) => rule.location_id))] },
    }),
    query.graph({
      entity: "shipping_option",
      fields: ["id", "provider_id", "price_type", "service_zone.fulfillment_set.id", "service_zone.fulfillment_set.type", "rules.*"],
      filters: { id: [...new Set(rules.map((rule) => rule.shipping_option_id))] },
    }),
  ])
  const byId = new Map(options.map((option) => [option.id, option]))
  return locations.flatMap((location) => {
    if (!location.sales_channels?.some((channel) => channel?.id === cart.sales_channel_id)) return []
    const address = location.address
    if (!address?.address_1 || !address.city || !address.postal_code || address.country_code?.toLowerCase() !== "au") {
      return []
    }
    // The requested date is checked later. Start with each location's highest-priority pickup rule.
    const rule = rules.filter((record) => record.location_id === location.id).sort((a, b) => b.priority - a.priority)[0]
    const option = byId.get(rule.shipping_option_id)
    const set = option?.service_zone?.fulfillment_set
    const rulesAllowCheckout = option?.rules?.every((rule) => (
      (rule?.attribute !== "enabled_in_store" || String(rule.value) === "true" && rule.operator === "eq") &&
      (rule?.attribute !== "is_return" || String(rule.value) === "false" && rule.operator === "eq")
    ))
    if (!option || set?.type !== "pickup" || !rulesAllowCheckout ||
        !location.fulfillment_sets?.some((locationSet) => locationSet?.id === set.id) ||
        (option.price_type === "calculated" && option.provider_id !== FLORIST_RATE_PROVIDER_ID)) {
      return []
    }
    return [{
      location_id: location.id, name: location.name, shipping_option_id: option.id,
      deferred: option.price_type === "calculated",
      address: {
        address_1: address.address_1, address_2: address.address_2 ?? "",
        city: address.city, province: address.province ?? "", postal_code: address.postal_code,
        country_code: "au",
      },
    }]
  })
}
