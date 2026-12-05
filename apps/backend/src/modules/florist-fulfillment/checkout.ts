import { createHash } from "node:crypto"
import type { BigNumberInput, IInventoryService, ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MathBN, MedusaError, Modules } from "@medusajs/framework/utils"
import { addShippingMethodToCartWorkflow } from "@medusajs/medusa/core-flows"
import { FLORIST_RATE_PROVIDER_ID } from "../florist-rate/provider-id"
import { floristRateData } from "../florist-rate/service"
import { validateCheckoutGifts } from "../florist-catalogue/gift-groups"
import { FLORIST_FULFILLMENT } from "."
import type FloristFulfillmentService from "./service"
import { listCheckoutPickupOptions } from "./pickup"
import type { DeliveryDetails } from "./delivery-details"
import { quoteAvailability, ruleCandidates, type DeliveryRequest, type ServiceRule } from "./rules"

export type CheckoutCart = {
  id: string
  sales_channel_id?: string | null
  currency_code: string
  total?: BigNumberInput
  item_total?: BigNumberInput
  item_tax_total?: BigNumberInput
  email?: string | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    company?: string | null
    phone?: string | null
    address_1?: string | null
    address_2?: string | null
    postal_code?: string | null
    province?: string | null
    city?: string | null
    country_code?: string | null
  } | null
  items?: Array<{
    id: string
    variant_id?: string | null
    quantity: number
    unit_price: BigNumberInput
    product_id?: string | null
    metadata?: Record<string, unknown> | null
  }> | null
  shipping_methods?: Array<{ shipping_option_id?: string | null; amount: BigNumberInput }> | null
  payment_collection?: {
    id: string
    amount?: BigNumberInput
    currency_code?: string
    payment_sessions?: Array<{ amount?: BigNumberInput; currency_code?: string; status?: string }>
  } | null
}

const hash = (data: unknown) => createHash("sha256").update(JSON.stringify(data)).digest("hex")
const money = (amount: BigNumberInput | undefined) => MathBN.convert(amount ?? 0).toString()
const cents = (amount: BigNumberInput) => Number(MathBN.mult(amount, 100).toString())

function cartDetails(cart: CheckoutCart) {
  return {
    id: cart.id,
    currency: cart.currency_code,
    merchandise: [money(cart.item_total), money(cart.item_tax_total)],
    email: cart.email ?? "",
    address: [cart.shipping_address?.address_1, cart.shipping_address?.address_2,
      cart.shipping_address?.postal_code, cart.shipping_address?.city, cart.shipping_address?.country_code],
    items: [...(cart.items ?? [])].sort((a, b) => a.id.localeCompare(b.id))
      .map((line) => [line.id, line.variant_id, line.quantity, money(line.unit_price)]),
  }
}

function pickupContact(cart: CheckoutCart) {
  return [cart.shipping_address?.first_name, cart.shipping_address?.last_name, cart.shipping_address?.phone]
}

function deliveryContact(cart: CheckoutCart) {
  return [...pickupContact(cart), cart.shipping_address?.company, cart.shipping_address?.province]
}

export function cartFingerprint(cart: CheckoutCart, pickup = false, bindDeliveryContact = false) {
  const { id, currency, email, address, items } = cartDetails(cart)
  return hash({
    id,
    currency,
    total: money(cart.total),
    email,
    address,
    items,
    ...(pickup && { collector: pickupContact(cart) }),
    ...(!pickup && bindDeliveryContact && { recipient: deliveryContact(cart) }),
    shipping: (cart.shipping_methods ?? []).map((method) =>
      [method.shipping_option_id, money(method.amount)]
    ),
  })
}

export function fulfilmentService(scope: MedusaContainer) {
  return scope.resolve<FloristFulfillmentService>(FLORIST_FULFILLMENT)
}

export async function readCheckoutCart(scope: MedusaContainer, filters: { id: string } | { payment_collection_id: string }) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const cartId = "id" in filters
    ? filters.id
    : (await query.graph({
        entity: "cart_payment_collection",
        fields: ["cart_id"],
        filters: { payment_collection_id: filters.payment_collection_id },
      })).data[0]?.cart_id

  if (!cartId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Checkout cart not found.")
  }
  const { data: [cart] } = await query.graph({
    entity: "cart",
    fields: [
      "id", "sales_channel_id", "currency_code", "email", "total", "item_total", "item_tax_total",
      "shipping_address.*", "items.*", "shipping_methods.*",
      "payment_collection.id", "payment_collection.amount", "payment_collection.currency_code",
      "payment_collection.payment_sessions.amount",
      "payment_collection.payment_sessions.currency_code",
      "payment_collection.payment_sessions.status",
    ],
    filters: { id: cartId },
  })
  if (!cart) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Checkout cart not found.")
  }
  return cart as unknown as CheckoutCart
}

export async function availability(scope: MedusaContainer, request: DeliveryRequest, options: {
  subtotalCents?: number
  leadMinutes?: number
  excludeCart?: string
  now?: Date
  draftRule?: ServiceRule
} = {}) {
  const service = fulfilmentService(scope)
  const rules: ServiceRule[] = (await service.listFloristServiceRules({ enabled: true }))
    .filter((rule) => rule.id !== options.draftRule?.id)
    .map((rule) => ({ ...rule, weekdays: rule.weekdays.map(Number) }))
  if (options.draftRule) rules.push(options.draftRule)
  const best = ruleCandidates(rules, request)[0]?.rule
  const now = options.now ?? new Date()
  const [overrides, active] = best
    ? await Promise.all([
        service.listFloristDateOverrides({ rule_id: best.id, date: request.date }),
        service.listFloristReservations({
          rule_id: best.id,
          date: request.date,
          state: ["held", "payment_pending", "booked", "exception"],
        }),
      ])
    : [[], []]
  const allocations = active.filter((item) =>
    item.cart_id !== options.excludeCart && (item.state !== "held" || new Date(item.expires_at) > now)
  )
  const quote = quoteAvailability({
    rules, request, now, overrides, allocations,
    subtotalCents: options.subtotalCents, productLeadMinutes: options.leadMinutes,
  })
  return quote.available ? {
    ...quote, override_version: overrides[0] ? new Date(overrides[0].updated_at).toISOString() : null,
  } : quote
}

export type CartQuoteInput = { request: DeliveryRequest; shipping_option_id?: string }

async function cartQuoteContext(scope: MedusaContainer, cart: CheckoutCart, selection: DeliveryRequest) {
  if (!cart.items?.length || cart.currency_code !== "aud" || !cart.email) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "An Australian cart with items and contact details is required.")
  }
  const request = { ...selection }
  if (request.method === "delivery") {
    const address = cart.shipping_address
    if (address?.country_code?.toLowerCase() !== "au" || !address.postal_code || !address.city) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add an Australian delivery address.")
    }
    request.postcode = address.postal_code.trim()
    request.suburb = address.city
  }
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const productIds = cart.items.flatMap((item) => item.product_id ? [item.product_id] : [])
  const { data: profiles } = productIds.length
    ? await query.graph({
        entity: "florist_product_profile", fields: ["lead_time_hours"],
        filters: { product_id: productIds },
      })
    : { data: [] }
  return {
    request,
    options: {
      subtotalCents: cents(MathBN.sub(cart.item_total ?? 0, cart.item_tax_total ?? 0)),
      leadMinutes: Math.max(0, ...profiles.map((profile) => (profile.lead_time_hours ?? 0) * 60)),
      excludeCart: cart.id,
    },
  }
}

async function getCartQuote(scope: MedusaContainer, cart: CheckoutCart, input: CartQuoteInput) {
  const { request, options } = await cartQuoteContext(scope, cart, input.request)
  const quote = await availability(scope, request, options)
  if (!quote.available) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, quote.reason)
  }
  const selected = input.shipping_option_id ?? cart.shipping_methods?.[0]?.shipping_option_id
  if (selected !== quote.shipping_option_id) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Choose the shipping option configured for this location and date.")
  }
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [shippingOption] } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "price_type", "provider_id", "service_zone.fulfillment_set.type"],
    filters: { id: selected },
  })
  if (shippingOption?.service_zone?.fulfillment_set?.type !== (request.method === "pickup" ? "pickup" : "shipping")) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "The shipping option does not support the selected fulfillment method.")
  }
  if (request.method === "pickup") {
    await requirePickupDetails(scope, cart, quote.location_id, selected)
  }
  const calculated = shippingOption?.price_type === "calculated" && shippingOption.provider_id === FLORIST_RATE_PROVIDER_ID
  if (!calculated && !matchingShippingMethod(cart, quote)) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "The shipping rate does not match the configured delivery quote.")
  }
  return { quote, request, options, calculated, review_token: quoteReviewToken(cart, quote, request) }
}

type AvailableQuote = Extract<Awaited<ReturnType<typeof availability>>, { available: true }>

function quoteReviewToken(cart: CheckoutCart, quote: AvailableQuote, request: DeliveryRequest) {
  const contact = request.method === "pickup" ? pickupContact(cart) : deliveryContact(cart)
  return hash([cartDetails(cart), contact, request, quote.rule_id, quote.version, quote.override_version, quote.fee_cents])
}

async function requirePickupDetails(scope: MedusaContainer, cart: CheckoutCart, location: unknown, shippingOption: unknown) {
  const pickup = (await listCheckoutPickupOptions(scope, cart)).find((option) =>
    option.location_id === location && option.shipping_option_id === shippingOption
  )
  const collector = cart.shipping_address
  const contact = pickupContact(cart)
  const normalize = (value?: string | null) => (value ?? "").trim().toLowerCase()
  const province = (value?: string | null) => normalize(value).replace(/^au-/, "")
  if (!pickup || !collector || contact.some((value, index) => !value?.trim() || value.length > (index === 2 ? 40 : 100)) ||
      province(collector.province) !== province(pickup.address.province) ||
      (["address_1", "address_2", "country_code", "city", "postal_code"] as const).some((field) =>
        normalize(collector[field]) !== normalize(pickup.address[field])
      )) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose a pickup location and enter the collector’s contact details.")
  }
}

function matchingShippingMethod(cart: CheckoutCart, quote: AvailableQuote) {
  const method = cart.shipping_methods?.[0]
  return cart.shipping_methods?.length === 1 && method?.shipping_option_id === quote.shipping_option_id &&
    MathBN.eq(method.amount, MathBN.div(quote.fee_cents, 100))
}

export async function reviewCartQuote(scope: MedusaContainer, cart: CheckoutCart, input: CartQuoteInput) {
  const { quote, review_token } = await getCartQuote(scope, cart, input)
  return { ...quote, review_token }
}

export async function confirmFloristInventory(scope: MedusaContainer, cart: CheckoutCart, locationId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: locations } = await query.graph({
    entity: "stock_location", fields: ["id", "sales_channels.id"],
  })
  const linked = locations.filter((location) =>
    location.sales_channels?.some((channel) => channel?.id === cart.sales_channel_id)
  )
  if (linked.length !== 1 || linked[0].id !== locationId) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Select a shipping option tied to the checkout stock location.")
  }
  const items = cart.items ?? []
  const variantIds = new Set(items.flatMap((item) => item.variant_id ? [item.variant_id] : []))
  if (!variantIds.size || items.some((item) => !item.variant_id)) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "The cart contains items without a purchasable variant.")
  }
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "manage_inventory", "inventory_items.inventory_item_id", "inventory_items.required_quantity"],
    filters: { id: [...variantIds] },
  })
  const byId = new Map(variants.map((variant) => [variant.id, variant]))
  const quantities = new Map<string, BigNumberInput>()
  for (const item of items) {
    const variant = byId.get(item.variant_id ?? "")
    if (!variant || (variant.manage_inventory && !variant.inventory_items?.length)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "An item in this cart is unavailable.")
    }
    if (!variant.manage_inventory) {
      continue
    }
    for (const inventory of variant.inventory_items ?? []) {
      if (inventory?.inventory_item_id) {
        quantities.set(inventory.inventory_item_id, MathBN.add(
          quantities.get(inventory.inventory_item_id) ?? 0,
          MathBN.mult(item.quantity, inventory.required_quantity ?? 1)
        ))
      }
    }
  }
  const inventory = scope.resolve<IInventoryService>(Modules.INVENTORY)
  const checks = await Promise.all([...quantities].map(([id, quantity]) =>
    inventory.confirmInventory(id, [locationId], quantity)
  ))
  if (checks.includes(false)) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "An item is no longer in stock at this location.")
  }
}

export async function prepareReservation(scope: MedusaContainer, input: CartQuoteInput & {
  cart_id: string
  review_token?: string
  slot: string
  terms_version: string
  gift_message: string | null
  anonymous_gift: boolean
  delivery_details?: DeliveryDetails | null
}) {
  const { cart_id: cartId } = input
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  const service = fulfilmentService(scope)

  return locking.execute(`florist-reservation:${cartId}`, async () => {
    const cart = await readCheckoutCart(scope, { id: cartId })
    if (input.request.method === "pickup" && input.delivery_details) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Delivery instructions are available for local delivery.")
    }
    await validateCheckoutGifts(scope, cart.sales_channel_id ?? "", cart.items ?? [])
    const terms = process.env.FLORIST_TERMS_VERSION
    if (!terms || input.terms_version !== terms) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Accept the current store terms before payment.")
    }
    const [existing] = await service.listFloristReservations({
      cart_id: cartId, state: ["held", "payment_pending", "booked", "exception"],
    })
    if (existing && existing.state !== "held") {
      throw new MedusaError(MedusaError.Types.CONFLICT, "This cart already has a payment attempt.")
    }

    const { quote: estimate, request, options, calculated, review_token } = await getCartQuote(scope, cart, input)
    if (((calculated || input.review_token) && input.review_token !== review_token) ||
        !estimate.slots.includes(input.slot)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "Check the latest shipping fee and time before continuing.")
    }
    if (calculated && !matchingShippingMethod(cart, estimate)) {
      await addShippingMethodToCartWorkflow(scope).run({
        input: {
          cart_id: cartId,
          options: [{
            id: estimate.shipping_option_id,
            data: floristRateData(cartId, estimate.location_id, estimate.fee_cents),
          }],
        },
      })
    }

    return locking.execute(`florist-capacity:${estimate.rule_id}:${request.date}`, async () => {
      const now = new Date()
      const current = await readCheckoutCart(scope, { id: cartId })
      const quote = await availability(scope, request, { ...options, now })
      if (!quote.available || quote.rule_id !== estimate.rule_id ||
          !quote.slots.includes(input.slot) ||
          quoteReviewToken(current, quote, request) !== review_token ||
          !matchingShippingMethod(current, quote)) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "The shipping quote changed or the slot is no longer available.")
      }
      const fingerprint = cartFingerprint(current, quote.method === "pickup", true)
      const snapshot = {
        ...quote,
        slot: input.slot,
        terms_version: terms,
        bind_delivery_contact: true,
        total: money(current.total),
      }
      const rows = await service.listFloristReservations({
        rule_id: quote.rule_id, date: quote.date,
        state: ["held", "payment_pending", "booked", "exception"],
      })
      for (const row of rows) {
        if (row.state === "held" && new Date(row.expires_at) <= now && row.id !== existing?.id) {
          await service.updateFloristReservations({ id: row.id, state: "released" })
        }
      }
      const used = new Set(rows.filter((row) => row.id !== existing?.id &&
        (row.state !== "held" || new Date(row.expires_at) > now)).map((row) => row.position))
      const position = Array.from({ length: quote.capacity }, (_, index) => index).find((index) => !used.has(index))
      if (position === undefined) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "The selected date is fully booked.")
      }
      const values = {
        rule_id: quote.rule_id, cart_id: cartId, date: quote.date, slot: input.slot, position,
        state: "held" as const, expires_at: new Date(now.getTime() + 15 * 60_000),
        fingerprint, quote: snapshot,
        gift_message: input.gift_message, anonymous_gift: input.anonymous_gift,
        delivery_details: input.delivery_details ?? null,
      }
      return existing
        ? service.updateFloristReservations({ id: existing.id, ...values })
        : service.createFloristReservations(values)
    })
  })
}

export async function requirePreparedCart(scope: MedusaContainer, cart: CheckoutCart) {
  await validateCheckoutGifts(scope, cart.sales_channel_id ?? "", cart.items ?? [])
  const service = fulfilmentService(scope)
  const [hold] = await service.listFloristReservations({
    cart_id: cart.id, state: ["held", "payment_pending", "booked"],
  })
  if (!hold || hold.fingerprint !== cartFingerprint(cart, hold.quote.method === "pickup", hold.quote.bind_delivery_contact === true) ||
      (hold.state !== "booked" && new Date(hold.expires_at) <= new Date())) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "The delivery selection expired or the cart changed. Review it again.")
  }
  if (!cart.payment_collection ||
      !MathBN.eq(cart.payment_collection.amount ?? 0, cart.total ?? 0) ||
      cart.payment_collection.currency_code !== cart.currency_code) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "The payment amount does not agree with the current cart.")
  }
  const [rule, overrides] = await Promise.all([
    service.retrieveFloristServiceRule(hold.rule_id),
    service.listFloristDateOverrides({ rule_id: hold.rule_id, date: hold.date }),
  ])
  const overrideVersion = overrides[0] ? new Date(overrides[0].updated_at).toISOString() : null
  if (!rule.enabled || hold.quote.version !== new Date(rule.updated_at).toISOString() ||
      hold.quote.override_version !== overrideVersion ||
      hold.quote.terms_version !== process.env.FLORIST_TERMS_VERSION) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "The delivery rules or terms changed. Review your selections.")
  }
  if (hold.quote.method === "pickup") {
    await requirePickupDetails(scope, cart, hold.quote.location_id, hold.quote.shipping_option_id)
  }
  return hold
}
