"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCartId } from "./cookies"
import { getFloristCartHeaders } from "./florist-grant"

type Quote = {
  slots: string[]
  fee_cents: number
  review_token: string
}

type DeliveryDetails = {
  access_instructions: string | null
  preferred_timing: string | null
  safe_drop: boolean
}

export type CheckoutBooking = {
  date: string
  slot: string
  method: "delivery" | "pickup"
  gift_message: string | null
  anonymous_gift: boolean
  delivery_details: DeliveryDetails | null
}

const errors: Record<string, string> = {
  ZONE_UNSUPPORTED: "This location is outside the configured service area.",
  ZONE_AMBIGUOUS: "The destination matches more than one delivery zone. Please contact the store.",
  DATE_UNAVAILABLE: "Choose another date.",
  CUTOFF_PASSED: "Today’s booking window has closed.",
  MINIMUM_ORDER: "The cart is below the minimum for this service.",
  CAPACITY_FULL: "This date is fully booked.",
}

type Selection = {
  method: "delivery" | "pickup"
  date: string
  postcode?: string
  suburb?: string
  location_id?: string
}

export type PickupOption = {
  location_id: string
  name: string
  shipping_option_id: string
  deferred: boolean
  address: {
    address_1: string
    address_2: string
    city: string
    province: string
    postal_code: string
    country_code: string
  }
}

export async function listFloristPickupOptions() {
  const cartId = await getCartId()
  const grant = await getFloristCartHeaders()
  if (!cartId || !grant["x-florist-cart-grant"]) return []
  return sdk.client.fetch<{ options: PickupOption[] }>(`/store/florist/carts/${encodeURIComponent(cartId)}/pickup-options`, {
    headers: grant, cache: "no-store",
  }).then(({ options }) => options)
}

export async function findFloristSlots(selection: Selection, shippingOptionId: string) {
  const cartId = await getCartId()
  const grant = await getFloristCartHeaders()
  if (!cartId || !grant["x-florist-cart-grant"]) {
    return { quote: null, error: "This cart session expired. Start a new cart to choose a date." }
  }
  try {
    const { quote } = await sdk.client.fetch<{ quote: Quote }>(`/store/florist/carts/${encodeURIComponent(cartId)}/quote`, {
      method: "POST", body: { request: selection, shipping_option_id: shippingOptionId },
      headers: { ...await getAuthHeaders(), ...grant }, cache: "no-store",
    })
    return { quote, error: null }
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    return { quote: null, error: errors[message] ?? (message || "Availability could not be checked. Try again.") }
  }
}

export async function reserveFloristSlot(input: {
  request: Selection
  shipping_option_id: string
  review_token: string
  slot: string
  gift_message: string | null
  anonymous_gift: boolean
  terms_version: string
  delivery_details?: DeliveryDetails | null
}) {
  const cartId = await getCartId()
  const grant = await getFloristCartHeaders()
  if (!cartId || !grant["x-florist-cart-grant"]) {
    return { error: "This cart session expired. Start a new cart to choose a date." }
  }
  try {
    await sdk.client.fetch(`/store/florist/carts/${cartId}/prepare`, {
      method: "POST",
      body: input,
      cache: "no-store",
      headers: { ...await getAuthHeaders(), ...grant },
    })
    return { error: null }
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    return { error: errors[message] ?? (message || "The appointment could not be saved. Try another slot.") }
  }
}

export async function readCheckoutBooking() {
  const cartId = await getCartId()
  const grant = await getFloristCartHeaders()
  if (!cartId || !grant["x-florist-cart-grant"]) return null
  return sdk.client.fetch<{ booking: CheckoutBooking }>(`/store/florist/carts/${encodeURIComponent(cartId)}/booking`, {
    headers: grant, cache: "no-store",
  }).then(({ booking }) => booking).catch(() => null)
}
