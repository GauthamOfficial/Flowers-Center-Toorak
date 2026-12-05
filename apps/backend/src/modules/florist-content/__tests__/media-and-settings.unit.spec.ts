import { isApprovedMediaUrl } from "../media-url"
import { contentBlock, defaultSiteSettings, siteSettings } from "../schema"

describe("approved media URLs", () => {
  const original = { ...process.env }
  afterEach(() => { process.env = { ...original } })

  it("accepts only the HTTPS media host when one is configured", () => {
    const env = { FLORIST_MEDIA_HOST: "media.example.test", NODE_ENV: "production" }
    expect(isApprovedMediaUrl("https://media.example.test/rose-01.webp", env)).toBe(true)
    expect(isApprovedMediaUrl("http://media.example.test/rose-01.webp", env)).toBe(false)
    expect(isApprovedMediaUrl("https://media.example.test:8443/rose.webp", env)).toBe(false)
    expect(isApprovedMediaUrl("https://user:pw@media.example.test/rose.webp", env)).toBe(false)
    expect(isApprovedMediaUrl("https://evil.test/media.example.test/rose.webp", env)).toBe(false)
    expect(isApprovedMediaUrl("https://media.example.test/rose.webp?x=1", env)).toBe(false)
  })

  it("accepts local static files only outside production", () => {
    expect(isApprovedMediaUrl("http://localhost:9000/static/rose.webp", { NODE_ENV: "development" })).toBe(true)
    expect(isApprovedMediaUrl("http://localhost:9000/app/rose.webp", { NODE_ENV: "development" })).toBe(false)
    expect(isApprovedMediaUrl("http://localhost:9000/static/rose.webp", { NODE_ENV: "production" })).toBe(false)
    expect(isApprovedMediaUrl("http://127.0.0.1:9000/static/rose.webp",
      { NODE_ENV: "development", MEDUSA_BACKEND_URL: "http://127.0.0.1:9000/" })).toBe(true)
  })

  it("allows on-server storage in production only with an HTTPS backend", () => {
    const env = { NODE_ENV: "production", FLORIST_MEDIA_STORAGE: "local", MEDUSA_BACKEND_URL: "https://api.example.test" }
    expect(isApprovedMediaUrl("https://api.example.test/static/rose-01.webp", env)).toBe(true)
    expect(isApprovedMediaUrl("https://api.example.test/app/rose.webp", env)).toBe(false)
    expect(isApprovedMediaUrl("https://evil.test/static/rose.webp", env)).toBe(false)
    expect(isApprovedMediaUrl("http://api.example.test/static/rose.webp", { ...env, MEDUSA_BACKEND_URL: "http://api.example.test" })).toBe(false)
    expect(isApprovedMediaUrl("https://api.example.test/static/rose.webp", { NODE_ENV: "production", FLORIST_MEDIA_STORAGE: "local" })).toBe(false)
  })

  it("validates the new homepage blocks", () => {
    process.env.FLORIST_MEDIA_HOST = "media.example.test"
    const image = { url: "https://media.example.test/a.webp", alt: "Peonies" }
    expect(contentBlock.safeParse({ type: "products", title: "Best sellers", limit: 4, collection_handle: "roses" }).success).toBe(true)
    expect(contentBlock.safeParse({ type: "products", title: "Picks", limit: 4, product_handles: ["red-rose"] }).success).toBe(true)
    expect(contentBlock.safeParse({ type: "products", title: "Both", limit: 4, collection_handle: "roses", product_handles: ["a"] }).success).toBe(false)
    expect(contentBlock.safeParse({ type: "products", title: "None", limit: 4 }).success).toBe(false)
    expect(contentBlock.safeParse({ type: "tiles", title: "Shop", tiles: [{ title: "Roses", image, link: { label: "Shop", path: "/store" } }] }).success).toBe(true)
    expect(contentBlock.safeParse({ type: "tiles", title: "Shop", tiles: [{ title: "Roses", image: { ...image, url: "https://evil.test/a.webp" }, link: { label: "Shop", path: "/store" } }] }).success).toBe(false)
    expect(contentBlock.safeParse({ type: "cards", title: "Services", cards: [{ title: "Weddings", body: "Ceremony flowers." }] }).success).toBe(true)
    expect(contentBlock.safeParse({ type: "cards", title: "Services", cards: [] }).success).toBe(false)
  })
})

describe("site settings", () => {
  it("accepts the defaults and a full configuration", () => {
    expect(siteSettings.safeParse(defaultSiteSettings).success).toBe(true)
    expect(siteSettings.safeParse({
      ...defaultSiteSettings,
      announcement: { enabled: true, text: "Same-day delivery before 1pm", link: { label: "Delivery", path: "/delivery" } },
      contact: { phone: "03 9000 0000", email: "hello@example.test", address: "1 Example St, Toorak VIC", map_url: "https://maps.example.test/x" },
      hours: [{ label: "Mon-Fri", value: "8am-6pm" }],
      social: [{ network: "instagram", url: "https://instagram.com/example" }],
      header_links: [{ label: "Weddings", path: "/weddings" }],
      footer_columns: [{ title: "Help", links: [{ label: "Delivery", path: "/delivery" }] }],
    }).success).toBe(true)
  })

  it("rejects unsafe links and an empty enabled announcement", () => {
    expect(siteSettings.safeParse({ ...defaultSiteSettings, announcement: { enabled: true, text: "" } }).success).toBe(false)
    expect(siteSettings.safeParse({ ...defaultSiteSettings, header_links: [{ label: "X", path: "//evil.test" }] }).success).toBe(false)
    expect(siteSettings.safeParse({ ...defaultSiteSettings, social: [{ network: "instagram", url: "javascript:alert(1)" }] }).success).toBe(false)
    expect(siteSettings.safeParse({ ...defaultSiteSettings, social: [{ network: "instagram", url: "http://instagram.com/x" }] }).success).toBe(false)
    expect(siteSettings.safeParse({ ...defaultSiteSettings, contact: { ...defaultSiteSettings.contact, map_url: "javascript:x" } }).success).toBe(false)
  })
})
