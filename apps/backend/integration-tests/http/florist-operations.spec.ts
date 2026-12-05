import { createHmac, randomInt, randomUUID } from "node:crypto"
import { melbourneNow } from "../../src/modules/florist-fulfillment/rules"

// Runs against the isolated localhost AU demo API, like florist-scoped.spec.ts.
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
  const text = await result.text()
  let data: Record<string, any> = {}
  try { data = JSON.parse(text) } catch { data = { text } }
  return { status: result.status, data, headers: result.headers, text }
}

async function accepted(path: string, body?: object, status = 200, headers?: Record<string, string>, method?: string) {
  const result = await request(path, body, headers, method)
  if (result.status !== status) {
    const route = path.replace(/(?:prod|cart|paycol|order|flrule|flhold|flredir)_[a-zA-Z0-9]+/g, ":id")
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
const admin = () => ({ authorization: `Bearer ${owner}` })
const day = (offset: number) =>
  new Date(Date.parse(melbourneNow().date) + offset * 86400000).toISOString().slice(0, 10)
const poll = async <T>(check: () => Promise<T | undefined>, label: string) => {
  for (let attempt = 0; attempt < 20; attempt++) {
    const value = await check()
    if (value !== undefined) return value
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error(`Timed out waiting for ${label}.`)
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

describe("florist operations, audit, reports and redirects", () => {
  it("reschedules a paid booking only into open capacity and audits the change", async () => {
    const [{ stock_locations }, { shipping_options }] = await Promise.all([
      accepted("/admin/stock-locations?limit=100", undefined, 200, admin()),
      accepted("/admin/shipping-options?limit=100", undefined, 200, admin()),
    ])
    const location = stock_locations.find((item: { name: string }) => item.name === "Melbourne Demo Studio")
    const shipping = shipping_options.find((item: { name: string }) => item.name === "Demo Delivery")
    const postcode = String(randomInt(3500, 3999))
    const ruleInput = {
      name: `Reschedule ${postcode}`, method: "delivery", location_id: location.id,
      shipping_option_id: shipping.id, enabled: true, postcodes: [postcode], suburbs: [],
      weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["10:00", "13:00"], cutoff: "16:00",
      horizon_days: 14, lead_minutes: 0, capacity: 1, slot_capacity: 1, priority: 98,
      fee_cents: 1250, minimum_cents: 0, free_from_cents: null,
    }
    const { result: rule } = await accepted("/admin/florist/fulfillment", { action: "rule", rule: ruleInput }, 200, admin())

    const audit = await accepted(`/admin/florist/audit?entity=florist_service_rule&entity_id=${rule.id}`, undefined, 200, admin())
    expect(audit.events).toContainEqual(expect.objectContaining({
      action: "service_rule.created", changes: expect.objectContaining({ fee_cents: { before: null, after: 1250 } }),
    }))
    await accepted("/admin/florist/audit", undefined, 401)

    const { regions } = await accepted("/store/regions")
    const region = regions.find((item: { currency_code: string }) => item.currency_code === "aud")
    const { products: [bouquet] } = await accepted("/store/products?handle=florist-au-demo-seasonal-bouquet")
    const address = {
      first_name: "Test", last_name: "Recipient", city: "Melbourne", address_1: "2 Demo Street",
      country_code: "au", postal_code: postcode, province: "au-vic",
    }
    const book = async (date: string) => {
      const { cart } = await accepted("/store/carts", {
        region_id: region.id, email: "reschedule-smoke@example.invalid",
        shipping_address: address, billing_address: address,
      })
      const header = { "x-florist-cart-grant": sign(cart.id) }
      await accepted(`/store/carts/${cart.id}/line-items`, { variant_id: bouquet.variants[0].id, quantity: 1 })
      await accepted(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping.id })
      const { payment_collection } = await accepted("/store/payment-collections", { cart_id: cart.id })
      await accepted(`/store/florist/carts/${cart.id}/prepare`, {
        request: { method: "delivery", postcode, suburb: "Melbourne", date }, slot: "13:00",
        terms_version: env("FLORIST_SMOKE_TERMS"), gift_message: null, anonymous_gift: false,
      }, 200, header)
      await accepted(`/store/payment-collections/${payment_collection.id}/payment-sessions`,
        { provider_id: "pp_system_default" }, 200, header)
      const { order } = await accepted(`/store/carts/${cart.id}/complete`, {}, 200, header)
      return poll(async () => {
        const calendar = await accepted(`/admin/florist/fulfillment?date=${date}`, undefined, 200, admin())
        return calendar.reservations.find((row: { order_id?: string; state: string }) =>
          row.order_id === order.id && row.state === "booked")
      }, "the booking to be confirmed")
    }

    const first = await book(day(1))
    const second = await book(day(2))
    const reschedule = (body: object) => request("/admin/florist/fulfillment", {
      action: "reschedule", id: first.id, reason: "Customer asked by phone to move delivery.", ...body,
    }, admin())

    expect((await reschedule({ date: day(3), slot: "10:00", customer_agreed: false })).status).toBe(400)
    expect((await request("/admin/florist/fulfillment", {
      action: "reschedule", id: first.id, date: day(3), slot: "10:00", reason: "No owner session supplied.", customer_agreed: true,
    })).status).toBe(401)
    const full = await reschedule({ date: day(2), slot: "10:00", customer_agreed: true })
    expect(full).toMatchObject({ status: 400, data: { message: "CAPACITY_FULL" } })
    expect((await reschedule({ date: day(30), slot: "10:00", customer_agreed: true })).data.message).toBe("DATE_UNAVAILABLE")

    const moved = await reschedule({ date: day(3), slot: "10:00", customer_agreed: true })
    expect(moved.status).toBe(200)
    expect(moved.data.result.reservation).toMatchObject({
      date: day(3), slot: "10:00",
      schedule_history: [expect.objectContaining({ from: { date: day(1), slot: "13:00" }, to: { date: day(3), slot: "10:00" } })],
    })
    expect((await accepted("/store/florist/availability", {
      method: "delivery", postcode, suburb: "Melbourne", date: day(1),
    })).quote).toMatchObject({ available: true })
    const events = await accepted(`/admin/florist/audit?entity=florist_reservation&entity_id=${first.id}`, undefined, 200, admin())
    expect(events.events).toContainEqual(expect.objectContaining({
      action: "booking.rescheduled", reason: "Customer asked by phone to move delivery.",
    }))

    const { order } = await accepted(`/admin/orders/${first.order_id}?fields=*payment_collections.payments`, undefined, 200, admin())
    const payment = order.payment_collections[0].payments[0]
    if (!payment.captured_at) {
      await accepted(`/admin/payments/${payment.id}/capture`, {}, 200, admin())
    }
    for (const operation of ["preparing", "ready"]) {
      await accepted("/admin/florist/fulfillment", { action: "operation", id: first.id, operation }, 200, admin())
    }
    expect((await reschedule({ date: day(4), slot: "10:00", customer_agreed: true })).status).toBe(400)

    // Courier handoff and proof of delivery on the ready booking.
    const fulfillment = (body: object) => request("/admin/florist/fulfillment", body, admin())
    const courier = { courier: "Demo Couriers", driver: "Sam", reference: "DC-1001", tracking_url: "https://track.example.invalid/DC-1001" }
    expect((await fulfillment({ action: "handoff", id: first.id, handoff: { ...courier, courier: "" } })).status).toBe(400)
    expect((await fulfillment({ action: "handoff", id: first.id, handoff: { ...courier, tracking_url: "http://track.example.invalid/x" } })).status).toBe(400)
    expect((await fulfillment({ action: "handoff", id: second.id, handoff: courier })).status).toBe(400)
    expect((await request("/admin/florist/fulfillment", { action: "handoff", id: first.id, handoff: courier })).status).toBe(401)
    await accepted("/admin/florist/fulfillment", { action: "handoff", id: first.id, handoff: courier }, 200, admin())
    const handedOff = (await accepted(`/admin/florist/fulfillment?date=${day(3)}`, undefined, 200, admin()))
      .reservations.find((row: { id: string }) => row.id === first.id)
    expect(handedOff).toMatchObject({ operation: "ready", handoff: expect.objectContaining({ ...courier, handed_over_at: expect.any(String) }) })

    expect((await fulfillment({ action: "delivered", id: first.id, proof: { notes: "Nobody home" } })).status).toBe(400)
    expect((await fulfillment({ action: "delivered", id: first.id, proof: { received_by: "Alex", photo_url: "https://evil.example.invalid/p.webp" } })).status).toBe(400)
    await accepted("/admin/florist/fulfillment", { action: "delivered", id: first.id, proof: { received_by: "Alex", notes: "Signed at the door" } }, 200, admin())
    const delivered = (await accepted(`/admin/florist/fulfillment?date=${day(3)}`, undefined, 200, admin()))
      .reservations.find((row: { id: string }) => row.id === first.id)
    expect(delivered).toMatchObject({
      operation: "fulfilled", delivery_proof: expect.objectContaining({ received_by: "Alex", delivered_at: expect.any(String) }),
    })
    expect((await fulfillment({ action: "handoff", id: first.id, handoff: courier })).status).toBe(400)
    const trail = await accepted(`/admin/florist/audit?entity=florist_reservation&entity_id=${first.id}`, undefined, 200, admin())
    expect(trail.events.map((event: { action: string }) => event.action)).toEqual(expect.arrayContaining(["booking.handed_off", "booking.delivered"]))

    await accepted("/admin/florist/fulfillment", { action: "rule", id: rule.id, rule: { ...ruleInput, enabled: false } }, 200, admin())
    const updates = await accepted(`/admin/florist/audit?entity=florist_service_rule&entity_id=${rule.id}`, undefined, 200, admin())
    expect(updates.events[0]).toMatchObject({
      action: "service_rule.updated", changes: { enabled: { before: true, after: false } },
    })
  }, 60000)

  it("reports sales and capacity for owners and exports CSV without customer contact details", async () => {
    await accepted("/admin/florist/reports", undefined, 401)
    expect((await request("/admin/florist/reports?from=2027-01-10&to=2026-12-01", undefined, admin())).status).toBe(400)
    expect((await request("/admin/florist/reports?from=2026-01-01&to=2026-12-01", undefined, admin())).status).toBe(400)
    const from = day(-1)
    const report = await accepted(`/admin/florist/reports?from=${from}&to=${day(0)}`, undefined, 200, admin())
    expect(report).toMatchObject({ from, to: day(0), truncated: false, basis: { currency: "AUD", timezone: "Australia/Melbourne" } })
    expect(report.sales.orders).toBeGreaterThan(0)
    expect(Number(report.sales.order_total)).toBeGreaterThan(0)
    expect(report.sales.products.length).toBeGreaterThan(0)
    expect(report.capacity.length).toBeGreaterThan(0)

    for (const dataset of ["orders", "products", "capacity"]) {
      const csv = await request(`/admin/florist/reports?from=${from}&to=${day(0)}&format=csv&dataset=${dataset}`, undefined, admin())
      expect(csv.status).toBe(200)
      expect(csv.headers.get("content-type")).toContain("text/csv")
      expect(csv.headers.get("content-disposition")).toContain(`florist-${dataset}-`)
      expect(csv.text).not.toContain("@example.invalid")
      expect(csv.text.split("\r\n").length).toBeGreaterThan(2)
    }
  }, 30000)

  it("serves owner-managed redirects and redirects renamed products without chains", async () => {
    const save = (source_path: string, target_path: string) =>
      request("/admin/florist/redirects", { action: "save", source_path, target_path }, admin())
    const lookup = (path: string) => request(`/store/florist/redirects?path=${encodeURIComponent(path)}`)
    const stamp = randomUUID().slice(0, 8)

    expect((await request("/admin/florist/redirects", { action: "save", source_path: "/a", target_path: "/b" })).status).toBe(401)
    expect((await save(`/pages/old-${stamp}`, "https://evil.example/x")).status).toBe(400)
    expect((await save(`/pages/old-${stamp}`, `/pages/old-${stamp}`)).status).toBe(400)
    expect((await save(`/pages/Old-${stamp}`, `/pages/new-${stamp}`)).status).toBe(200)
    expect((await lookup(`/pages/old-${stamp}`)).data.redirect).toEqual({
      source_path: `/pages/old-${stamp}`, target_path: `/pages/new-${stamp}`,
    })
    expect((await lookup("//evil.example")).status).toBe(400)
    await accepted("/admin/florist/redirects", { action: "disable", source_path: `/pages/old-${stamp}` }, 200, admin())
    expect((await lookup(`/pages/old-${stamp}`)).status).toBe(404)

    const { product } = await accepted("/admin/products", {
      title: `Redirect test ${stamp}`, handle: `redirect-a-${stamp}`, status: "draft",
      options: [{ title: "Size", values: ["One"] }],
      variants: [{ title: "One", options: { Size: "One" }, prices: [{ currency_code: "aud", amount: 10 }] }],
    }, 200, admin())
    const rename = async (handle: string) =>
      accepted(`/admin/products/${product.id}`, { handle }, 200, admin())
    const target = async (path: string) => {
      const result = await lookup(path)
      return result.status === 200 ? result.data.redirect.target_path as string : undefined
    }
    const waitFor = (path: string, expected: string) =>
      poll(async () => (await target(path)) === expected ? true : undefined, `${path} to redirect to ${expected}`)

    // The product.created subscriber records the first handle asynchronously.
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await rename(`redirect-b-${stamp}`)
    await waitFor(`/products/redirect-a-${stamp}`, `/products/redirect-b-${stamp}`)
    await rename(`redirect-c-${stamp}`)
    await waitFor(`/products/redirect-b-${stamp}`, `/products/redirect-c-${stamp}`)
    await waitFor(`/products/redirect-a-${stamp}`, `/products/redirect-c-${stamp}`)
    await rename(`redirect-a-${stamp}`)
    await waitFor(`/products/redirect-c-${stamp}`, `/products/redirect-a-${stamp}`)
    await poll(async () => (await lookup(`/products/redirect-a-${stamp}`)).status === 404 ? true : undefined,
      "the live handle to stop redirecting")
    await accepted(`/admin/products/${product.id}`, undefined, 200, admin(), "DELETE")
  }, 60000)
})
