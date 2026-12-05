import type { RemoteQueryFunction } from "@medusajs/framework/types"
import { getVariantAvailability } from "@medusajs/framework/utils"

export type StockVariant = {
  id?: string | null
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
} | null

export type StockProduct = {
  id: string
  sales_channels?: ({ id?: string | null } | null)[] | null
  variants?: StockVariant[] | null
}

/** Variants that can always be bought, whatever the stock count. */
const unlimited = (variant: NonNullable<StockVariant>) =>
  variant.manage_inventory === false || variant.allow_backorder === true

/**
 * The channel whose stock locations decide availability: the florist checkout
 * channel when the product is sold there, otherwise its first channel.
 */
export function stockChannel(product: StockProduct, preferred = process.env.FLORIST_CHECKOUT_SALES_CHANNEL_ID) {
  const channels = (product.sales_channels ?? []).map((channel) => channel?.id).filter((id): id is string => Boolean(id))
  return preferred && channels.includes(preferred) ? preferred : channels[0]
}

/**
 * A product is in stock when at least one variant can be bought: it does not
 * track stock, allows backorders, or has stock in the channel's locations.
 * A variant with no linked inventory item has no stock limit.
 */
export function isInStock(product: StockProduct, availability: Map<string, number | null>) {
  return (product.variants ?? []).some((variant) => {
    if (!variant?.id) return false
    if (unlimited(variant)) return true
    const quantity = availability.get(variant.id)
    // null: no inventory item is linked, so nothing limits the quantity.
    // undefined: availability was not computed, so the variant cannot be confirmed.
    return quantity === null || (quantity !== undefined && quantity > 0)
  })
}

/** In-stock state for each product, using Medusa's own availability rules per sales channel. */
export async function loadStock(products: StockProduct[], query: Omit<RemoteQueryFunction, symbol>) {
  const byChannel = new Map<string, string[]>()
  for (const product of products) {
    const channel = stockChannel(product)
    if (!channel) continue
    const tracked = (product.variants ?? [])
      .filter((variant): variant is NonNullable<StockVariant> & { id: string } => Boolean(variant?.id) && !unlimited(variant!))
      .map((variant) => variant.id)
    if (tracked.length) byChannel.set(channel, [...(byChannel.get(channel) ?? []), ...tracked])
  }

  const availability = new Map<string, number | null>()
  for (const [channel, variantIds] of byChannel) {
    const result = await getVariantAvailability(query, { variant_ids: variantIds, sales_channel_id: channel })
    for (const id of variantIds) {
      availability.set(id, result[id]?.availability ?? null)
    }
  }

  return new Map(products.map((product) => [
    product.id,
    // A product outside every sales channel cannot be bought.
    Boolean(stockChannel(product)) && isInStock(product, availability),
  ]))
}
