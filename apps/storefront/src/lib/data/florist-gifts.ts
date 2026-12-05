import "server-only"
import { sdk } from "@lib/config"
import { isVariantInStock } from "@lib/util/inventory"
import { listProducts } from "./products"

export type GiftChoice = {
  variantId: string
  title: string
  amount: number
}

export async function listGiftChoices(productId: string, countryCode: string): Promise<GiftChoice[]> {
  if (!process.env.FLORIST_CHECKOUT_SALES_CHANNEL_ID) return []
  try {
    const { gifts } = await sdk.client.fetch<{ gifts: { variant_id: string; product_id: string }[] }>(
      `/store/florist/products/${encodeURIComponent(productId)}/gifts`, { cache: "no-store" }
    )
    if (!gifts.length) return []
    const { response } = await listProducts({
      countryCode, queryParams: { id: [...new Set(gifts.map((gift) => gift.product_id))], limit: gifts.length },
    })
    return gifts.flatMap((gift) => {
      const product = response.products.find((entry) => entry.id === gift.product_id)
      const variant = product?.variants?.find((entry) => entry.id === gift.variant_id)
      const amount = variant?.calculated_price?.calculated_amount
      if (!product || !variant || typeof amount !== "number" || !isVariantInStock(variant)) return []
      const title = (product.variants?.length ?? 0) > 1 ? `${product.title} · ${variant.title}` : product.title
      return [{ variantId: gift.variant_id, title, amount }]
    })
  } catch {
    return []
  }
}
