"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "./locale-actions"
import { getFloristCartHeaders, setFloristCartGrant, setFloristOrderGrant } from "./florist-grant"
import { listFloristPickupOptions } from "./florist-checkout"
import { giftRole } from "@lib/util/florist-gift-line"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
/**
 * Medusa answers an overlapping database change to the same cart with a
 * generic 409 "conflicted with another request" before applying it, so that
 * change can safely be sent again. Florist rules also use 409, with their own
 * message (for example "This cart already has a payment attempt"); those are
 * passed straight to the shopper because retrying cannot change them.
 */
async function retryOnCartConflict<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      const { status, message } = (error ?? {}) as { status?: number; message?: string }
      if (status !== 409 || !message?.includes("conflicted with another request")) {
        throw error
      }
      if (attempt >= 2) {
        throw new Error("Your cart was still saving a previous change. Please try again.")
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)))
    }
  }
}

export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name"

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      cache: "no-store",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCart(undefined, "id,region_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)
    await setFloristCartGrant(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })

      return cart
    })
    .catch(medusaError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
  giftVariantIds = [],
  giftGroupId,
}: {
  variantId: string
  quantity: number
  countryCode: string
  giftVariantIds?: string[]
  giftGroupId?: string
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
    ...(await getFloristCartHeaders()),
  }

  const added = retryOnCartConflict(() => giftVariantIds.length
    ? sdk.client.fetch(`/store/florist/carts/${encodeURIComponent(cart.id)}/gifts`, {
        method: "POST", body: {
          variant_id: variantId, quantity, group_id: giftGroupId ?? crypto.randomUUID(),
          gift_variant_ids: giftVariantIds,
        }, headers,
      })
    : sdk.store.cart.createLineItem(cart.id, { variant_id: variantId, quantity }, {}, headers))
  await added
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
    ...(await getFloristCartHeaders()),
  }

  await retryOnCartConflict(() =>
    sdk.store.cart.updateLineItem(cartId, lineId, { quantity }, {}, headers))
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
    ...(await getFloristCartHeaders()),
  }

  const cart = await retrieveCart(cartId)
  const grouped = giftRole(cart?.items?.find((item) => item.id === lineId)?.metadata)
  const removed = retryOnCartConflict(() => grouped ? sdk.client.fetch(
    `/store/florist/carts/${encodeURIComponent(cartId)}/gifts/${encodeURIComponent(lineId)}`,
    { method: "DELETE", headers },
  ) : sdk.store.cart.deleteLineItem(cartId, lineId, {}, headers))
  await removed
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return retryOnCartConflict(() =>
    sdk.store.cart.addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers))
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
    ...(await getFloristCartHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
      return resp
    })
    .catch(medusaError)
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return retryOnCartConflict(() =>
    sdk.store.cart.update(cartId, { promo_codes: codes }, {}, headers))
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function submitPromotionForm(
  _currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code")
  if (typeof code !== "string" || !code.trim()) {
    return "Enter a promotion code."
  }

  try {
    await applyPromotions([code.trim()])
  } catch (error) {
    return error instanceof Error ? error.message : "Could not apply the promotion."
  }
}

function readAddress(formData: FormData, prefix: "shipping_address" | "billing_address") {
  const value = (name: string) => {
    const field = formData.get(`${prefix}.${name}`)
    return typeof field === "string" ? field : undefined
  }

  return {
    first_name: value("first_name"),
    last_name: value("last_name"),
    address_1: value("address_1"),
    address_2: value("address_2"),
    company: value("company"),
    postal_code: value("postal_code"),
    city: value("city"),
    country_code: value("country_code"),
    province: value("province"),
    phone: value("phone"),
  }
}

export async function setAddresses(_currentState: unknown, formData: FormData) {
  const shippingAddress = readAddress(formData, "shipping_address")
  const email = formData.get("email")
  const countryCode = shippingAddress.country_code?.toLowerCase()
  if (!countryCode || !/^[a-z]{2}$/.test(countryCode) || typeof email !== "string") {
    return "Enter your email and select a shipping country."
  }

  try {
    const cart = await retrieveCart()
    await updateCart({
      ...(cart?.metadata?.florist_fulfillment === "pickup" && {
        metadata: { ...cart.metadata, florist_fulfillment: "delivery", florist_pickup_location: null },
      }),
      shipping_address: { ...shippingAddress, country_code: countryCode },
      billing_address: formData.get("same_as_billing") === "on"
        ? shippingAddress
        : readAddress(formData, "billing_address"),
      email,
    })
  } catch (error) {
    return error instanceof Error ? error.message : "Could not save the addresses."
  }

  redirect(`/${countryCode}/checkout?step=delivery`)
}

export async function setPickupAddresses(_currentState: unknown, formData: FormData) {
  const field = (name: string) => String(formData.get(name) ?? "").trim()
  const collector = {
    first_name: field("collector.first_name"),
    last_name: field("collector.last_name"),
    phone: field("collector.phone"),
  }
  const email = field("email")
  const billing = readAddress(formData, "billing_address")
  if (!collector.first_name || !collector.last_name || !collector.phone || !email ||
      !billing.first_name?.trim() || !billing.last_name?.trim() || !billing.address_1?.trim() ||
      !billing.postal_code?.trim() || !billing.country_code) {
    return "Enter your collector contact and billing details."
  }

  let optionId: string
  try {
    const [cart, options] = await Promise.all([retrieveCart(), listFloristPickupOptions()])
    const option = options.find((entry) => entry.location_id === field("pickup_location"))
    if (!cart || !option) return "The pickup location is no longer available."
    await updateCart({
      email, billing_address: billing,
      shipping_address: { ...option.address, ...collector },
      metadata: { ...cart.metadata, florist_fulfillment: "pickup", florist_pickup_location: option.location_id },
    })
    if (!option.deferred) {
      await setShippingMethod({ cartId: cart.id, shippingMethodId: option.shipping_option_id })
    }
    optionId = option.shipping_option_id
  } catch (error) {
    return error instanceof Error ? error.message : "Could not save pickup details."
  }
  redirect(`/au/checkout?${new URLSearchParams({ step: "appointment", shipping_option: optionId })}`)
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
    ...(await getFloristCartHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag, { expire: 0 })

    await setFloristOrderGrant(cartRes.order.id)
    await removeCartId()
    redirect(`/${countryCode}/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag, { expire: 0 })

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag, { expire: 0 })

  redirect(`/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    headers,
    cache: "no-store",
  })
}
