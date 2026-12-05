"use server"

import { listGiftChoices } from "./florist-gifts"
import { listProducts } from "./products"
import { getRegion } from "./regions"

const handlePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const countryPattern = /^[a-z]{2}$/

/**
 * Everything the quick view needs, loaded the same way as the product page:
 * prices for the visitor's region, stock, florist profile and gift add-ons.
 */
export async function getQuickView(handle: string, countryCode: string) {
  if (!handlePattern.test(handle) || handle.length > 200 || !countryPattern.test(countryCode)) {
    return null
  }
  const region = await getRegion(countryCode)
  if (!region) {
    return null
  }
  const {
    response: { products },
  } = await listProducts({
    countryCode,
    queryParams: { handle, limit: 1 },
    includeFloristProfile: true,
  })
  const product = products.find((item) => item.handle === handle)
  if (!product) {
    return null
  }
  const gifts = await listGiftChoices(product.id, countryCode)
  return { product, region, gifts }
}
