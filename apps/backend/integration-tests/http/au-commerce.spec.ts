import type { HttpTypes } from "@medusajs/framework/types"

type DemoProduct = HttpTypes.StoreProduct & {
  florist_product_profile?: {
    flower_types?: string[]
    gift_variant_ids?: string[]
  }
}

const configured = (name: string) => {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Set ${name} for the isolated AU demo integration suite.`)
  }
  return value
}

let url: URL
let key: string

beforeAll(() => {
  url = new URL(configured("AU_SMOKE_API_URL"))
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname)) {
    throw new Error("Run the integration suite against the localhost AU demo API.")
  }
  key = configured("AU_SMOKE_PUBLISHABLE_KEY")
})

async function api<T>(
  path: string,
  { body, token, status = 200, store = path.startsWith("/store/") }: {
    body?: object
    token?: string
    status?: number
    store?: boolean
  } = {}
): Promise<T> {
  const response = await fetch(new URL(path, url), {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(store && { "x-publishable-api-key": key }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  expect(response.status).toBe(status)
  return response.json() as Promise<T>
}

async function products() {
  const { products } = await api<{ products: DemoProduct[] }>("/store/products?" + new URLSearchParams({
    limit: "10",
    fields: "+variants.sku,+florist_product_profile.flower_types,+florist_product_profile.gift_variant_ids",
  }))
  const bouquet = products.find((product) => product.handle === "florist-au-demo-seasonal-bouquet")!
  const vase = products.find((product) => product.handle === "florist-au-demo-ceramic-vase")!
  expect(bouquet).toBeDefined()
  expect(vase).toBeDefined()
  return { bouquet, vase, products }
}

async function login(user: "OWNER" | "OTHER") {
  const { token } = await api<{ token: string }>("/auth/user/emailpass", {
    body: {
      email: configured(`AU_SMOKE_${user}_EMAIL`),
      password: configured(`AU_SMOKE_${user}_PASSWORD`),
    },
  })
  return token
}

describe("isolated Australian commerce", () => {
  it("exposes only approved profile fields through the AU catalogue", async () => {
    const { bouquet, products: catalogue } = await products()
    expect(catalogue).toHaveLength(2)
    expect(bouquet.florist_product_profile?.flower_types).toContain("Seasonal stems")
    expect(bouquet.florist_product_profile?.gift_variant_ids).toBeUndefined()
    const { results } = await api<{
      results: { hits: { id: string; document: { min_price_aud: number } }[] }[]
    }>("/store/search", {
      body: { entity: "product", fields: ["id", "min_price_aud"], filters: { q: "Seasonal" } },
    })
    expect(results[0].hits).toContainEqual({
      id: bouquet.id,
      document: expect.objectContaining({ min_price_aud: 65 }),
    })
  })

  it("restricts profile writes and validates gift ownership", async () => {
    const { bouquet, vase } = await products()
    const path = `/admin/products/${bouquet.id}/florist-profile`
    const [owner, other] = await Promise.all([login("OWNER"), login("OTHER")])
    const { variants } = await api<{ variants: { id: string; product_id: string }[] }>(
      "/admin/product-variants?sku=FCT-DEMO-VASE-I&fields=id,title,sku,product_id",
      { token: owner }
    )
    expect(variants).toMatchObject([{ id: vase.variants![0].id, product_id: vase.id }])
    const { profile } = await api<{ profile: Record<string, unknown> }>(path, { token: owner })
    const {
      flower_types, occasions, colours, curated_groups, seasonal_substitution_notes, lead_time_hours,
    } = profile
    const body = {
      flower_types, occasions, colours, curated_groups, seasonal_substitution_notes, lead_time_hours,
      gift_variant_ids: [vase.variants![0].id],
      care_instructions: "Synthetic care text updated by the integration suite.",
    }
    await api(path, { body, status: 401 })
    await api(path, { body, token: other, status: 403 })
    await api(path, { body: { ...body, gift_variant_ids: [bouquet.variants![0].id] }, token: owner, status: 400 })
    const saved = await api<{ profile: Record<string, unknown> }>(path, { body, token: owner })
    expect(saved.profile).toMatchObject(body)
    const reread = await api<{ profile: Record<string, unknown> }>(path, { token: owner })
    expect(reread.profile).toMatchObject(body)
  })

  it("completes an AUD order with native inventory, shipping and replay protection", async () => {
    const { bouquet } = await products()
    const { regions } = await api<{ regions: HttpTypes.StoreRegion[] }>("/store/regions")
    const region = regions.find((candidate) => candidate.countries?.some((country) => country.iso_2 === "au"))!
    expect(region.currency_code).toBe("aud")
    const address = {
      first_name: "Demo", last_name: "Buyer", city: "Melbourne",
      address_1: "1 Demo Street", country_code: "au", postal_code: "3000", province: "au-vic",
    }
    const { cart } = await api<{ cart: HttpTypes.StoreCart }>("/store/carts", {
      body: {
        region_id: region.id, email: "phase01-buyer@example.invalid",
        shipping_address: address, billing_address: address,
      },
    })
    const variant = bouquet.variants!.find((item) => item.sku === "FCT-DEMO-BOUQUET-S")!
    const cartPath = `/store/carts/${cart.id}`
    await api(`${cartPath}/line-items`, { body: { variant_id: variant.id, quantity: 100 }, status: 400 })
    await api(`${cartPath}/line-items`, { body: { variant_id: variant.id, quantity: 1 } })
    const { shipping_options } = await api<{ shipping_options: HttpTypes.StoreCartShippingOption[] }>(
      `/store/shipping-options?cart_id=${cart.id}`
    )
    const shipping = shipping_options.find((option) => option.name === "Demo Delivery")!
    expect(shipping.amount).toBe(12.5)
    await api(`${cartPath}/shipping-methods`, { body: { option_id: shipping.id } })
    const { payment_collection } = await api<{ payment_collection: { id: string } }>(
      "/store/payment-collections", { body: { cart_id: cart.id } }
    )
    await api(`/store/payment-collections/${payment_collection.id}/payment-sessions`, {
      body: { provider_id: "pp_system_default" },
    })
    const complete = () => api<{ type: string; order: HttpTypes.StoreOrder }>(
      `${cartPath}/complete`, { body: {} }
    )
    const first = await complete()
    const replay = await complete()
    expect(first.type).toBe("order")
    expect(first.order.currency_code).toBe("aud")
    expect(first.order.total).toBe(77.5)
    expect(first.order.items?.[0].quantity).toBe(1)
    expect(replay.order.id).toBe(first.order.id)
  })
})
