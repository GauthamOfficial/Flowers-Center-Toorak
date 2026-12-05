import { createHmac, randomInt, randomUUID } from "node:crypto"
import { melbourneNow } from "../../src/modules/florist-fulfillment/rules"

const env = (name: string) => {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Set ${name} for the isolated florist integration suite.`)
  }
  return value
}
let origin: URL
let key: string
let owner: string

async function request(path: string, body?: object, headers: Record<string, string> = {}, method = body ? "POST" : "GET") {
  const result = await fetch(new URL(path, origin), {
    method,
    body: body ? JSON.stringify(body) : undefined,
    headers: {
      "content-type": "application/json",
      ...(path.startsWith("/store/") && { "x-publishable-api-key": key }),
      ...headers,
    },
    signal: AbortSignal.timeout(14000),
  })
  return { status: result.status, data: await result.json() }
}

async function accepted(path: string, body?: object, status = 200, headers?: Record<string, string>, method?: string) {
  const result = await request(path, body, headers, method)
  if (result.status !== status) {
    const route = path.replace(/(?:prod|cart|paycol|order|flrule|flrev)_[a-zA-Z0-9]+/g, ":id")
    throw new Error(`${route}: expected ${status}, got ${result.status} (${result.data.message ?? result.data.type ?? "response"})`)
  }
  return result.data
}

const sign = (id: string) => {
  const expiry = Math.floor(Date.now() / 1000) + 600
  const signature = createHmac("sha256", env("FLORIST_SMOKE_SECRET"))
    .update(`${id}.${expiry}`).digest("hex")
  return `${expiry}.${signature}`
}

beforeAll(async () => {
  origin = new URL(env("FLORIST_SMOKE_API"))
  if (origin.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(origin.hostname)) {
    throw new Error("Use the isolated localhost AU demo API.")
  }
  key = env("FLORIST_SMOKE_KEY")
  owner = (await accepted("/auth/user/emailpass", {
    email: env("FLORIST_SMOKE_OWNER_EMAIL"),
    password: env("FLORIST_SMOKE_OWNER_PASSWORD"),
  })).token
}, 15000)

const admin = () => ({ authorization: `Bearer ${owner}` })

async function createCustomer() {
  const credentials = { email: `${randomUUID()}@example.invalid`, password: randomUUID() }
  const registration = await accepted("/auth/customer/emailpass/register", credentials)
  await accepted("/store/customers", {
    email: credentials.email, first_name: "Test", last_name: "Customer",
  }, 200, { authorization: `Bearer ${registration.token}` })
  const login = await accepted("/auth/customer/emailpass", credentials)
  return { email: credentials.email, headers: { authorization: `Bearer ${login.token}` } }
}

describe("scoped florist checkout and publishing", () => {
  it("keeps linked gifts separate from standalone items and removes a bouquet and its gifts together", async () => {
    const { regions } = await accepted("/store/regions")
    const region = regions.find((item: { currency_code: string }) => item.currency_code === "aud")
    const { products: [bouquet] } = await accepted("/store/products?handle=florist-au-demo-seasonal-bouquet")
    const { products: [vase] } = await accepted("/store/products?handle=florist-au-demo-ceramic-vase")
    const base = bouquet.variants.find((item: { sku: string }) => item.sku === "FCT-DEMO-BOUQUET-S").id
    const gift = vase.variants[0].id
    const group = randomUUID()
    const tagged = { florist_gift_group: group, florist_gift_role: "gift" }
    await accepted("/store/carts", { region_id: region.id, items: [{ variant_id: gift, quantity: 1, metadata: tagged }] }, 400)
    const { gifts } = await accepted(`/store/florist/products/${bouquet.id}/gifts`)
    expect(gifts).toEqual([{ variant_id: gift, product_id: vase.id }])
    const { cart } = await accepted("/store/carts", { region_id: region.id })
    const route = `/store/carts/${cart.id}`
    const groups = `/store/florist/carts/${cart.id}/gifts`
    const grant = { "x-florist-cart-grant": sign(cart.id) }
    await accepted(`${route}/line-items`, { variant_id: gift, quantity: 1, metadata: tagged }, 400)
    await accepted(`${route}/line-items`, { variant_id: gift, quantity: 1 })
    const input = { group_id: group, variant_id: base, quantity: 1, gift_variant_ids: [gift] }
    await accepted(groups, input, 401)
    await accepted(groups, { ...input, gift_variant_ids: [base] }, 400, grant)
    const twoAdds = await Promise.all([request(groups, input, grant), request(groups, input, grant)])
    expect(twoAdds.map(({ status }) => status)).toEqual([200, 200])
    const { cart: subtotal } = await accepted(`${route}?fields=+items.metadata,+items.unit_price`)
    expect(subtotal.total).toBe(113)
    expect(subtotal.items).toHaveLength(3)
    const parent = subtotal.items.find((line: { metadata?: { florist_gift_role?: string } }) =>
      line.metadata?.florist_gift_role === "bouquet"
    )
    const child = subtotal.items.find((line: { metadata?: { florist_gift_role?: string } }) =>
      line.metadata?.florist_gift_role === "gift"
    )
    await accepted(`${route}/line-items/${parent.id}`, { quantity: 2 }, 401)
    await accepted(`${route}/line-items/${child.id}`, { quantity: 2 }, 409, grant)
    await accepted(`${route}/line-items/${parent.id}`, { quantity: 2 }, 200, grant)
    await accepted(`${route}/line-items/${child.id}`, { quantity: 2 }, 200, grant)
    await accepted(`${route}/line-items/${parent.id}`, { quantity: 1 }, 409, grant)
    await accepted(`${route}/line-items/${parent.id}`, { quantity: 0 }, 409, grant)
    await accepted(`${route}/line-items/${parent.id}`, { quantity: 2, metadata: {} }, 400, grant)
    await accepted(`${route}/line-items/${parent.id}`, undefined, 409, grant, "DELETE")
    await accepted(`${groups}/${parent.id}`, undefined, 401, {}, "DELETE")
    const deleted = await accepted(`${groups}/${parent.id}`, undefined, 200, grant, "DELETE")
    expect(new Set(deleted.removed_ids)).toEqual(new Set([parent.id, child.id]))
    const { cart: ungrouped } = await accepted(`${route}?fields=+items.metadata`)
    expect(ungrouped.items).toHaveLength(1)
    expect(ungrouped.items[0]).toMatchObject({ variant_id: gift, quantity: 1 })

    const profilePath = `/admin/products/${vase.id}/florist-profile`
    const { profile } = await accepted(profilePath, undefined, 200, admin())
    const settings = {
      flower_types: profile?.flower_types ?? [], occasions: profile?.occasions ?? [],
      colours: profile?.colours ?? [], curated_groups: profile?.curated_groups ?? [],
      care_instructions: profile?.care_instructions ?? null,
      seasonal_substitution_notes: profile?.seasonal_substitution_notes ?? null,
      lead_time_hours: profile?.lead_time_hours ?? null, gift_variant_ids: profile?.gift_variant_ids ?? [],
    }
    await accepted(profilePath, { ...settings, gift_only: true }, 200, admin())
    try {
      await accepted("/store/carts", { region_id: region.id, items: [{ variant_id: gift, quantity: 1 }] }, 400)
      await accepted(`${route}/line-items`, { variant_id: gift, quantity: 1 }, 400)
      await accepted(groups, { ...input, group_id: randomUUID() }, 200, grant)
    } finally {
      await accepted(profilePath, { ...settings, gift_only: profile?.gift_only ?? false }, 200, admin())
    }
  }, 30000)

  it("books pickup using the configured shop address and a separate collector", async () => {
    const { stock_locations: locations } = await accepted("/admin/stock-locations", undefined, 200, admin())
    const { shipping_options: shippingOptions } = await accepted("/admin/shipping-options", undefined, 200, admin())
    const location = locations.find((item: { name: string }) => item.name === "Melbourne Demo Studio")
    const shipping = shippingOptions.find((item: { name: string }) => item.name === "Demo Studio Pickup")
    const date = new Date(Date.parse(melbourneNow().date) + 86_400_000).toISOString().slice(0, 10)
    const rule = {
      name: "Synthetic studio pickup", method: "pickup", location_id: location.id,
      shipping_option_id: shipping.id, enabled: true, postcodes: [], suburbs: [],
      weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["14:00"], cutoff: "16:00",
      horizon_days: 14, lead_minutes: 0, capacity: 4, slot_capacity: 4, priority: 78,
      fee_cents: 0, minimum_cents: 0, free_from_cents: null,
    }
    const { result: created } = await accepted("/admin/florist/fulfillment", { action: "rule", rule }, 200, admin())
    try {
      const { regions } = await accepted("/store/regions")
      const region = regions.find((item: { currency_code: string }) => item.currency_code === "aud")
      const { products } = await accepted("/store/products?handle=florist-au-demo-ceramic-vase")
      const billing = {
        first_name: "Synthetic", last_name: "Purchaser", city: "Melbourne", address_1: "1 Billing Street",
        country_code: "au", postal_code: "3000", province: "VIC",
      }
      const { cart } = await accepted("/store/carts", {
        region_id: region.id, email: "pickup-smoke@example.invalid", billing_address: billing,
      })
      const cartPath = `/store/carts/${cart.id}`
      const floristPath = `/store/florist/carts/${cart.id}`
      const header = { "x-florist-cart-grant": sign(cart.id) }
      await accepted(`${cartPath}/line-items`, { variant_id: products[0].variants[0].id, quantity: 1 })
      await accepted(`${floristPath}/pickup-options`, undefined, 401)
      const { options } = await accepted(`${floristPath}/pickup-options`, undefined, 200, header)
      const choice = options.find((entry: { location_id: string }) => entry.location_id === location.id)
      expect(choice).toMatchObject({ shipping_option_id: shipping.id, address: { postal_code: "3142" } })

      const input = { request: { method: "pickup", location_id: location.id, date }, shipping_option_id: shipping.id }
      await accepted(`${floristPath}/quote`, input, 400, header)
      const collector = { first_name: "Synthetic", last_name: "Collector", phone: "0400000000" }
      await accepted(cartPath, { shipping_address: { ...choice.address, ...collector } })
      await accepted(`${cartPath}/shipping-methods`, { option_id: shipping.id })
      const { quote } = await accepted(`${floristPath}/quote`, input, 200, header)
      expect(quote).toMatchObject({ method: "pickup", fee_cents: 0, slots: ["14:00"] })
      const prepare = (review_token: string) => ({
        ...input, review_token, slot: "14:00", terms_version: env("FLORIST_SMOKE_TERMS"),
        gift_message: null, anonymous_gift: false,
      })
      await accepted(`${floristPath}/prepare`, prepare(quote.review_token), 200, header)
      const { payment_collection } = await accepted("/store/payment-collections", { cart_id: cart.id })
      const payment = `/store/payment-collections/${payment_collection.id}/payment-sessions`
      await accepted(cartPath, { shipping_address: { ...choice.address, ...collector, phone: "0400000001" } })
      await accepted(payment, { provider_id: "pp_system_default" }, 409, header)
      const { quote: revised } = await accepted(`${floristPath}/quote`, input, 200, header)
      await accepted(`${floristPath}/prepare`, prepare(revised.review_token), 200, header)
      await accepted(payment, { provider_id: "pp_system_default" }, 200, header)
      const completed = await accepted(`${cartPath}/complete`, {}, 200, header)
      expect(completed).toMatchObject({ type: "order", order: {
        currency_code: "aud", total: 24,
        shipping_address: { postal_code: "3142", last_name: "Collector", phone: "0400000001" },
        billing_address: { postal_code: "3000", last_name: "Purchaser" },
      } })
    } finally {
      await accepted("/admin/florist/fulfillment", {
        action: "rule", id: created.id, rule: { ...rule, enabled: false },
      }, 200, admin())
    }
  }, 45000)

  it("charges the reviewed native calculated rate when the basket qualifies for free delivery", async () => {
    const { stock_locations: locations } = await accepted("/admin/stock-locations", undefined, 200, admin())
    const { shipping_options: shippingOptions } = await accepted("/admin/shipping-options", undefined, 200, admin())
    const location = locations.find((item: { name: string }) => item.name === "Melbourne Demo Studio")
    const shipping = shippingOptions.find((item: { name: string }) => item.name === "Demo Calculated Delivery")
    const postcode = String(randomInt(3100, 3300))
    const date = new Date(Date.parse(melbourneNow().date) + 86_400_000).toISOString().slice(0, 10)
    const selection = { method: "delivery", postcode, suburb: "Melbourne", date }
    const rule = {
      name: `Calculated smoke ${postcode}`, method: "delivery", location_id: location.id,
      shipping_option_id: shipping.id, enabled: true, postcodes: [postcode], suburbs: [],
      weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["13:00"], cutoff: "16:00",
      horizon_days: 14, lead_minutes: 0, capacity: 2, slot_capacity: 2, priority: 99,
      fee_cents: 1500, minimum_cents: 0, free_from_cents: 10000,
    }
    const { result: created } = await accepted("/admin/florist/fulfillment", { action: "rule", rule }, 200, admin())
    try {
      const { regions } = await accepted("/store/regions")
      const region = regions.find((item: { currency_code: string }) => item.currency_code === "aud")
      const { products } = await accepted("/store/products?handle=florist-au-demo-seasonal-bouquet")
      const variant = products[0].variants.find((item: { sku: string }) => item.sku === "FCT-DEMO-BOUQUET-S")
      const address = {
        first_name: "Synthetic", last_name: "Buyer", city: "Melbourne", address_1: "1 Demo Street",
        country_code: "au", postal_code: postcode, province: "au-vic",
      }
      const { cart } = await accepted("/store/carts", {
        region_id: region.id, email: "rates-smoke@example.invalid",
        shipping_address: address, billing_address: address,
      })
      const { cart: basket } = await accepted(`/store/carts/${cart.id}/line-items`, { variant_id: variant.id, quantity: 1 })
      const header = { "x-florist-cart-grant": sign(cart.id) }
      const input = { request: selection, shipping_option_id: shipping.id }
      const quotePath = `/store/florist/carts/${cart.id}/quote`
      await accepted(quotePath, input, 401)
      const getQuote = async () => (await accepted(quotePath, input, 200, header)).quote
      const original = await getQuote()
      expect(original.fee_cents).toBe(1500)
      const preview = {
        action: "preview", id: created.id, rule: { ...rule, fee_cents: 1700 }, request: selection, subtotal_cents: 6500,
      }
      await accepted("/admin/florist/fulfillment", preview, 401)
      expect(await accepted("/admin/florist/fulfillment", preview, 200, admin()))
        .toMatchObject({ result: { available: true, fee_cents: 1700 }, uses_draft: true })
      expect((await getQuote()).fee_cents).toBe(1500)
      const prepare = (review_token?: string) => request(`/store/florist/carts/${cart.id}/prepare`, {
        ...input, review_token, slot: "13:00", terms_version: env("FLORIST_SMOKE_TERMS"),
        gift_message: null, anonymous_gift: false,
      }, header)
      expect((await prepare()).status).toBe(409)
      await accepted(`/store/carts/${cart.id}/shipping-methods`, {
        option_id: shipping.id, data: { fee_cents: 0, rate_signature: "0".repeat(64) },
      }, 400)
      await accepted("/admin/florist/fulfillment", {
        action: "override", override: {
          rule_id: created.id, date, closed: false, slots: null, cutoff: null, capacity: null, surcharge_cents: 450,
        },
      }, 200, admin())
      expect((await prepare(original.review_token)).status).toBe(409)
      const withSurcharge = await getQuote()
      expect(withSurcharge.fee_cents).toBe(1950)
      const line = basket.items[0]
      await accepted(`/store/carts/${cart.id}/line-items/${line.id}`, { quantity: 2 })
      expect((await prepare(withSurcharge.review_token)).status).toBe(409)
      const reviewed = await getQuote()
      expect(reviewed.fee_cents).toBe(450)
      const held = await prepare(reviewed.review_token)
      expect(held).toMatchObject({ status: 200, data: { reservation: { quote: { fee_cents: 450 } } } })
      const { cart: priced } = await accepted(`/store/carts/${cart.id}`)
      expect(priced).toMatchObject({ total: 134.5, shipping_methods: [{ amount: 4.5 }] })
      const { payment_collection } = await accepted("/store/payment-collections", { cart_id: cart.id })
      await accepted(`/store/payment-collections/${payment_collection.id}/payment-sessions`,
        { provider_id: "pp_system_default" }, 200, header)
      const completed = await accepted(`/store/carts/${cart.id}/complete`, {}, 200, header)
      expect(completed).toMatchObject({ type: "order", order: { currency_code: "aud", total: 134.5 } })
      const orderId = completed.order.id
      const release = {
        action: "release_cancelled", id: held.data.reservation.id, reason: "Synthetic cancellation and settled refund.",
      }
      await accepted("/admin/florist/fulfillment", release, 401)
      await accepted("/admin/florist/fulfillment", release, 409, admin())
      const { order } = await accepted(`/store/orders/${orderId}?fields=*payment_collections.payments`,
        undefined, 200, { "x-florist-order-grant": sign(orderId) })
      const payment = order.payment_collections[0].payments[0]
      if (!payment.captured_at) {
        await accepted(`/admin/payments/${payment.id}/capture`, {}, 200, admin())
      }
      const preparation = `/admin/florist/fulfillment/preparation?date=${date}&location_id=${location.id}&method=delivery`
      const orderNumber = String(order.display_id)
      await accepted(preparation, undefined, 401)
      await accepted("/admin/florist/fulfillment/preparation?date=tomorrow", undefined, 400, admin())
      const { rows: sheet } = await accepted(`${preparation}&operation=pending`, undefined, 200, admin())
      const preparationRow = sheet.find((row: { order_number: string }) => row.order_number === orderNumber)
      expect(preparationRow).toMatchObject({
        method: "delivery", label: null, items: [{ sku: variant.sku, quantity: 2, gift: false }],
      })
      expect(JSON.stringify(sheet)).not.toContain("rates-smoke@example.invalid")
      expect(JSON.stringify(sheet)).not.toContain("1 Demo Street")
      const { rows: labels } = await accepted(`${preparation}&format=labels`, undefined, 200, admin())
      expect(labels.find((row: { order_number: string }) => row.order_number === orderNumber))
        .toMatchObject({ label: { recipient: "Synthetic Buyer", address: ["1 Demo Street", null] }, items: [] })
      const csv = await fetch(new URL(`${preparation}&format=csv`, origin), { headers: admin() })
      expect(csv.status).toBe(200)
      expect(csv.headers.get("cache-control")).toBe("private, no-store")
      expect(csv.headers.get("content-disposition")).toContain("attachment")
      const exportBody = await csv.text()
      expect(exportBody).toContain(variant.sku)
      expect(exportBody).not.toMatch(/rates-smoke|Synthetic Buyer|1 Demo Street/)
      await accepted(`/admin/orders/${orderId}/cancel`, {}, 200, admin())
      const afterCancellation = await accepted(preparation, undefined, 200, admin())
      expect(afterCancellation.rows).not.toContainEqual(expect.objectContaining({ order_number: orderNumber }))
      const released = await accepted("/admin/florist/fulfillment", release, 200, admin())
      expect(released.result).toMatchObject({
        state: "released", order_id: orderId, recovery: { type: "native_cancellation", reason: release.reason },
      })
      const retry = await accepted("/admin/florist/fulfillment", {
        ...release, reason: "A retry must preserve the original release reason.",
      }, 200, admin())
      expect(retry.result.recovery).toEqual(released.result.recovery)
    } finally {
      await accepted("/admin/florist/fulfillment", {
        action: "rule", id: created.id, rule: { ...rule, enabled: false },
      }, 200, admin())
    }
  }, 45000)

  it("guards the last slot and native orders and moderates a verified review", async () => {
    const locationData = await accepted("/admin/stock-locations?limit=20&fields=id,name", undefined, 200, admin())
    const shippingData = await accepted("/admin/shipping-options?limit=20&fields=id,name", undefined, 200, admin())
    const location = locationData.stock_locations.find((item: { name: string }) => item.name === "Melbourne Demo Studio")
    const shipping = shippingData.shipping_options.find((item: { name: string }) => item.name === "Demo Delivery")
    const postcode = String(randomInt(3500, 3999))
    const tomorrow = new Date(Date.parse(melbourneNow().date) + 86400000).toISOString().slice(0, 10)
    const selection = { method: "delivery", postcode, suburb: "Melbourne", date: tomorrow }
    const { result: rule } = await accepted("/admin/florist/fulfillment", {
      action: "rule",
      rule: {
        name: `Smoke ${postcode}`, method: "delivery", location_id: location.id,
        shipping_option_id: shipping.id, enabled: true, postcodes: [postcode], suburbs: [],
        weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["13:00"], cutoff: "16:00",
        horizon_days: 14, lead_minutes: 0, capacity: 1, slot_capacity: 1, priority: 99,
        fee_cents: 1250, minimum_cents: 0, free_from_cents: null,
      },
    }, 200, admin())
    expect((await accepted("/store/florist/availability", selection)).quote).toMatchObject({ slots: ["13:00"] })
    const regions = (await accepted("/store/regions")).regions
    const region = regions.find((item: { currency_code: string }) => item.currency_code === "aud")
    const catalogue = await accepted("/store/products?handle=florist-au-demo-seasonal-bouquet")
    const variant = catalogue.products[0].variants[0]
    const { gifts: [eligible] } = await accepted(`/store/florist/products/${catalogue.products[0].id}/gifts`)
    const address = {
      first_name: "Test", last_name: "Buyer", city: "Melbourne", address_1: "1 Demo Street",
      address_2: "Ward 3", company: "Synthetic Hospital",
      country_code: "au", postal_code: postcode, province: "au-vic",
    }
    const delivery_details = { access_instructions: "Leave with reception.", preferred_timing: "Afternoon if possible.", safe_drop: false }
    const makeCart = async (customer?: Awaited<ReturnType<typeof createCustomer>>) => {
      const { cart } = await accepted("/store/carts", {
        region_id: region.id, email: customer?.email ?? "scoped-smoke@example.invalid",
        shipping_address: address, billing_address: address,
      }, 200, customer?.headers)
      const header = { ...customer?.headers, "x-florist-cart-grant": sign(cart.id) }
      if (customer) {
        await accepted(`/store/florist/carts/${cart.id}/gifts`, {
          group_id: randomUUID(), variant_id: variant.id, quantity: 1, gift_variant_ids: [eligible.variant_id],
        }, 200, header)
      } else {
        await accepted(`/store/carts/${cart.id}/line-items`, { variant_id: variant.id, quantity: 1 })
      }
      await accepted(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping.id }, 200, customer?.headers)
      const { payment_collection } = await accepted("/store/payment-collections",
        { cart_id: cart.id }, 200, customer?.headers)
      return { id: cart.id, collection: payment_collection.id, header }
    }
    const first = await makeCart()
    const second = await makeCart()
    const pay = { provider_id: "pp_system_default" }
    await accepted(`/store/payment-collections/${first.collection}/payment-sessions`, pay, 401)
    await accepted(`/store/payment-collections/${first.collection}/payment-sessions`, pay, 409, first.header)
    const prepare = (cart: typeof first, date = tomorrow) => request(`/store/florist/carts/${cart.id}/prepare`, {
      request: { ...selection, date }, slot: "13:00", terms_version: env("FLORIST_SMOKE_TERMS"),
      gift_message: "Enjoy your flowers.", anonymous_gift: true, delivery_details,
    }, cart.header)
    const races = await Promise.all([prepare(first), prepare(second)])
    if (races.filter(({ status }) => status === 200).length !== 1) {
      throw new Error(`Expected one hold. Responses: ${races.map((item) => `${item.status} ${item.data.message ?? "ok"}`).join(" | ")}`)
    }
    const winner = races[0].status === 200 ? first : second
    expect((await accepted("/store/florist/availability", selection)).quote)
      .toMatchObject({ available: false, reason: "CAPACITY_FULL" })
    await accepted(`/store/payment-collections/${winner.collection}/payment-sessions`,
      { ...pay, data: { capture_method: "automatic" } }, 400, winner.header)
    await accepted(`/store/payment-collections/${winner.collection}/payment-sessions`, pay, 200, winner.header)
    const reviewBooking = `/store/florist/carts/${winner.id}/booking`
    await accepted(reviewBooking, undefined, 401)
    expect((await accepted(reviewBooking, undefined, 200, winner.header)).booking).toMatchObject({
      gift_message: "Enjoy your flowers.", anonymous_gift: true, delivery_details,
    })
    const path = `/store/carts/${winner.id}/complete`
    const result = await accepted(path, {}, 200, winner.header)
    expect(result).toMatchObject({ type: "order", order: {
      currency_code: "aud", shipping_address: { address_2: "Ward 3", company: "Synthetic Hospital" },
    } })
    const bookingPath = `/store/florist/orders/${result.order.id}/booking`
    await accepted(bookingPath, undefined, 401)
    const orderPath = `/store/orders/${result.order.id}`
    const orderGrant = { "x-florist-order-grant": sign(result.order.id) }
    await accepted(orderPath, undefined, 404)
    await accepted(orderPath, undefined, 401, { "x-florist-order-grant": sign(winner.id) })
    expect((await accepted(orderPath, undefined, 200, orderGrant)).order.id).toBe(result.order.id)
    const replay = await accepted(path, {}, 200, winner.header)
    expect(replay.order.id).toBe(result.order.id)
    for (let attempt = 0; attempt < 6; attempt++) {
      const booking = await accepted(bookingPath, undefined, 200, orderGrant)
      if (booking.status === "confirmed") {
        expect(booking).toMatchObject({ date: tomorrow, slot: "13:00", method: "delivery" })
        break
      }
      if (attempt === 5) {
        throw new Error("The booking never became authoritative.")
      }
      await new Promise((resolve) => setTimeout(resolve, 500))
    }

    const [customer, other] = await Promise.all([createCustomer(), createCustomer()])
    const purchaser = await makeCart(customer)
    const later = new Date(Date.parse(tomorrow) + 86400000).toISOString().slice(0, 10)
    expect((await prepare(purchaser, later)).status).toBe(200)
    await accepted(`/store/payment-collections/${purchaser.collection}/payment-sessions`, pay, 200, purchaser.header)
    const sale = await accepted(`/store/carts/${purchaser.id}/complete`, {}, 200, purchaser.header)
    const buyerOrderPath = `/store/orders/${sale.order.id}?fields=*payment_collections.payments,*items`
    await accepted(buyerOrderPath, undefined, 404, other.headers)
    const { order } = await accepted(buyerOrderPath, undefined, 200, customer.headers)
    expect(order.items).toContainEqual(expect.objectContaining({
      variant_id: eligible.variant_id, metadata: expect.objectContaining({ florist_gift_role: "gift" }),
    }))
    const reviewPath = "/store/florist/reviews"
    const review = {
      order_id: order.id, order_item_id: order.items.find((item: { variant_id: string }) => item.variant_id === variant.id).id, rating: 5,
      title: `Review ${randomUUID()}`, body: "A verified synthetic test purchase.",
    }
    const productReviews = `${reviewPath}/${catalogue.products[0].id}`
    const before = await accepted(productReviews)
    await accepted(reviewPath, review, 401)
    await accepted(reviewPath, review, 404, other.headers)
    const payment = order.payment_collections[0].payments[0]
    if (!payment.captured_at) {
      await accepted(`/admin/payments/${payment.id}/capture`, {}, 200, admin())
    }
    await accepted(reviewPath, review, 202, customer.headers)
    await accepted(reviewPath, review, 409, customer.headers)
    expect((await accepted(productReviews)).count).toBe(before.count)
    const queue = await accepted("/admin/florist/reviews?status=pending", undefined, 200, admin())
    const pending = queue.reviews.find((item: { title: string }) => item.title === review.title)
    await accepted("/admin/florist/reviews", { id: pending.id, status: "published" }, 200, admin())
    const published = await accepted(productReviews)
    expect(published.count).toBe(before.count + 1)
    expect(published.reviews).toContainEqual(expect.objectContaining({ title: review.title, verified_purchase: true }))
    await accepted("/admin/florist/reviews", { id: pending.id, status: "rejected" }, 200, admin())
    await accepted("/admin/florist/operations", undefined, 401)
    const operations = await accepted("/admin/florist/operations", undefined, 200, admin())
    expect(operations.days).toContainEqual(expect.objectContaining({ date: tomorrow, booked: expect.any(Number) }))
    expect(operations.email.enabled).toBe(false)
    await accepted("/admin/florist/fulfillment", { action: "rule", id: rule.id, rule: {
      name: rule.name, method: rule.method, location_id: rule.location_id,
      shipping_option_id: rule.shipping_option_id, enabled: false, postcodes: [postcode], suburbs: [],
      weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["13:00"], cutoff: "16:00",
      horizon_days: 14, lead_minutes: 0, capacity: 1, slot_capacity: 1, priority: 99,
      fee_cents: 1250, minimum_cents: 0, free_from_cents: null,
    } }, 200, admin())
  }, 45000)

  it("commits only one native order when two prepared carts compete for the final tracked unit", async () => {
    const sku = "FCT-DEMO-BOUQUET-D"
    const [{ stock_locations }, { shipping_options }, { inventory_items }, { products }, { regions }] = await Promise.all([
      accepted("/admin/stock-locations", undefined, 200, admin()),
      accepted("/admin/shipping-options", undefined, 200, admin()),
      accepted(`/admin/inventory-items?sku=${sku}`, undefined, 200, admin()),
      accepted("/store/products?handle=florist-au-demo-seasonal-bouquet"),
      accepted("/store/regions"),
    ])
    const location = stock_locations.find((item: { name: string }) => item.name === "Melbourne Demo Studio")
    const shipping = shipping_options.find((item: { name: string }) => item.name === "Demo Delivery")
    const variant = products[0].variants.find((item: { sku: string }) => item.sku === sku)
    const region = regions.find((item: { currency_code: string }) => item.currency_code === "aud")
    const inventoryId = inventory_items[0].id
    const levelsPath = `/admin/inventory-items/${inventoryId}/location-levels`
    const readLevel = async () => (await accepted(`${levelsPath}?location_id=${location.id}`, undefined, 200, admin())).inventory_levels[0]
    const original = await readLevel()
    const updateStock = (stocked_quantity: number) => accepted(`${levelsPath}/${location.id}`, { stocked_quantity }, 200, admin())
    const reserved = Number(original.reserved_quantity)
    const date = new Date(Date.parse(melbourneNow().date) + 7 * 86_400_000).toISOString().slice(0, 10)
    const postcode = String(randomInt(2700, 2999))
    const selection = { method: "delivery", postcode, suburb: "Melbourne", date }
    const rule = {
      name: `Final-stock test ${postcode}`, method: selection.method, location_id: location.id,
      shipping_option_id: shipping.id, enabled: true, postcodes: [postcode], suburbs: [],
      weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["12:00", "13:00"], cutoff: "16:00",
      horizon_days: 14, lead_minutes: 0, capacity: 2, slot_capacity: 1, priority: 99,
      fee_cents: 1250, minimum_cents: 0, free_from_cents: null,
    }
    const { result: created } = await accepted("/admin/florist/fulfillment", { action: "rule", rule }, 200, admin())
    const orders: string[] = []
    try {
      await updateStock(reserved + 1)
      const address = {
        first_name: "Inventory", last_name: "Smoke", city: "Melbourne", address_1: "1 Demo Street",
        country_code: "au", postal_code: postcode, province: "au-vic",
      }
      const prepare = async (slot: string) => {
        const { cart } = await accepted("/store/carts", {
          region_id: region.id, email: `${randomUUID()}@example.invalid`, shipping_address: address, billing_address: address,
        })
        const header = { "x-florist-cart-grant": sign(cart.id) }
        await accepted(`/store/carts/${cart.id}/line-items`, { variant_id: variant.id, quantity: 1 })
        await accepted(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping.id })
        await accepted(`/store/florist/carts/${cart.id}/prepare`, {
          request: selection, slot, terms_version: env("FLORIST_SMOKE_TERMS"), gift_message: null, anonymous_gift: false,
        }, 200, header)
        const { payment_collection } = await accepted("/store/payment-collections", { cart_id: cart.id })
        await accepted(`/store/payment-collections/${payment_collection.id}/payment-sessions`,
          { provider_id: "pp_system_default" }, 200, header)
        return { id: cart.id, header }
      }
      const carts = await Promise.all([prepare("12:00"), prepare("13:00")])
      const results = await Promise.all(carts.map((cart) => request(`/store/carts/${cart.id}/complete`, {}, cart.header)))
      orders.push(...results.flatMap(({ data }) => data.type === "order" ? [data.order.id] : []))
      expect(results.map(({ status }) => status).sort()).toEqual([200, 400])
      expect(orders).toHaveLength(1)
      const loser = carts[results.findIndex(({ status }) => status !== 200)]
      expect((await accepted(`/store/carts/${loser.id}?fields=id,completed_at`)).cart.completed_at).toBeNull()
      expect(Number((await readLevel()).reserved_quantity)).toBe(reserved + 1)
    } finally {
      for (const order of orders) await accepted(`/admin/orders/${order}/cancel`, {}, 200, admin())
      await updateStock(Number(original.stocked_quantity))
      await accepted("/admin/florist/fulfillment", { action: "rule", id: created.id, rule: { ...rule, enabled: false } }, 200, admin())
    }
  }, 45000)

  it("keeps drafts private, publishes revisions, accepts a service enquiry, and unpublishes", async () => {
    const handle = `test-service-${randomUUID().slice(0, 10)}`
    const route = `/admin/florist/content/${handle}`
    const publicRoute = `/store/florist/content/${handle}`
    const document = {
      title: "Private draft", description: "Isolated fixture", kind: "service", indexable: false,
      blocks: [{ type: "text", title: "Planning", body: "Discuss plans with the store." }],
    }
    await accepted(route, { action: "save", expected: null, document }, 401)
    const saved = await accepted(route, { action: "save", expected: null, document }, 200, admin())
    await accepted(publicRoute, undefined, 404)
    await accepted(route, { action: "publish", revision: saved.page.draft_id }, 200, admin())
    expect((await accepted(publicRoute)).page.document.title).toBe("Private draft")
    const next = await accepted(route, { action: "save", expected: saved.page.draft_id,
      document: { ...document, title: "Revised draft" },
    }, 200, admin())
    expect((await accepted(publicRoute)).page.document.title).toBe("Private draft")
    await accepted(route, { action: "publish", revision: next.page.draft_id }, 200, admin())
    expect((await accepted(publicRoute)).page.document.title).toBe("Revised draft")
    await accepted(route, { action: "publish", revision: saved.page.draft_id }, 200, admin())
    expect((await accepted(publicRoute)).page.document.title).toBe("Private draft")
    await accepted("/store/florist/enquiries", {
      name: "Test Enquirer", email: `${handle}@example.invalid`, phone: null,
      service_handle: handle, event_date: null, message: "This is a synthetic enquiry.",
      consent: true, website: "",
    }, 202)
    const inbox = await accepted("/admin/florist/enquiries?status=new", undefined, 200, admin())
    expect(inbox.enquiries.some((item: { service_handle: string }) => item.service_handle === handle)).toBe(true)
    await accepted(route, { action: "unpublish" }, 200, admin())
    await accepted(publicRoute, undefined, 404)
  }, 25000)
})
