import { randomUUID } from "node:crypto"
import sharp from "sharp"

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
    signal: AbortSignal.timeout(20000),
  })
  const text = await result.text()
  let data: Record<string, any> = {}
  try { data = JSON.parse(text) } catch { data = { text } }
  return { status: result.status, data }
}

async function accepted(path: string, body?: object, status = 200, headers?: Record<string, string>, method?: string) {
  const result = await request(path, body, headers, method)
  if (result.status !== status) {
    throw new Error(`${path}: expected ${status}, got ${result.status} (${result.data.message ?? result.data.type ?? "response"})`)
  }
  return result.data
}

const admin = () => ({ authorization: `Bearer ${owner}` })

async function upload(name: string, type: string, bytes: Buffer) {
  const form = new FormData()
  form.append("files", new Blob([new Uint8Array(bytes)], { type }), name)
  const result = await fetch(new URL("/admin/uploads", origin), {
    method: "POST", body: form, headers: admin(), signal: AbortSignal.timeout(20000),
  })
  return { status: result.status, data: await result.json() as Record<string, any> }
}

const photo = () => sharp({ create: { width: 3200, height: 2000, channels: 3, background: "#c8426a" } })
  .jpeg({ quality: 90 })
  .withMetadata({ exif: { IFD0: { Copyright: "Synthetic test", Make: "Example" } } })
  .toBuffer()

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

describe("florist media library and site settings", () => {
  it("stores every admin image upload as resized WebP without metadata", async () => {
    const uploaded = await upload("Garden Roses.JPG", "image/jpeg", await photo())
    expect(uploaded.status).toBe(200)
    const [file] = uploaded.data.files
    expect(file.url).toMatch(/\.webp$/)

    const served = await fetch(file.url)
    expect(served.status).toBe(200)
    const bytes = Buffer.from(await served.arrayBuffer())
    const meta = await sharp(bytes).metadata()
    expect(meta).toMatchObject({ format: "webp", width: 2560, height: 1600 })
    expect(meta.exif).toBeUndefined()

    const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")
    expect((await upload("logo.svg", "image/svg+xml", svg)).status).toBe(400)
    expect((await upload("disguised.jpg", "image/jpeg", Buffer.from("not an image"))).status).toBe(400)
    expect((await upload("notes.pdf", "application/pdf", Buffer.from("%PDF-1.4"))).status).toBe(400)

    const presigned = await request("/admin/uploads/presigned-urls",
      { originalname: "rose.jpg", mime_type: "image/jpeg", size: 1000 }, admin())
    expect(presigned.status).toBeGreaterThanOrEqual(400)

    await accepted(`/admin/uploads/${encodeURIComponent(file.id)}`, undefined, 200, admin(), "DELETE")
  }, 60000)

  it("registers media, edits descriptions, and refuses to delete images still in use", async () => {
    const { files } = (await upload("peonies.png", "image/png",
      await sharp({ create: { width: 800, height: 600, channels: 4, background: "#f5d0dc" } }).png().toBuffer())).data
    const unauthenticated = await request("/admin/florist/media", { files, alt: "x" })
    expect(unauthenticated.status).toBe(401)
    expect((await request("/admin/florist/media", { files: [{ ...files[0], url: "https://evil.test/a.webp" }], alt: "Peonies" }, admin())).status).toBe(400)

    const tag = randomUUID().slice(0, 8)
    const { media: [asset] } = await accepted("/admin/florist/media", { files, alt: `Peonies ${tag}` }, 201, admin())
    expect(asset).toMatchObject({ width: 800, height: 600, mime_type: "image/webp", url: files[0].url })

    const found = await accepted(`/admin/florist/media?q=${tag}`, undefined, 200, admin())
    expect(found.media.map((item: { id: string }) => item.id)).toEqual([asset.id])
    const renamed = await accepted(`/admin/florist/media/${asset.id}`, { alt: `Blush peonies ${tag}` }, 200, admin())
    expect(renamed.media.alt).toBe(`Blush peonies ${tag}`)

    const handle = `media-${tag}`
    const document = (image?: { url: string; alt: string }) => ({
      title: "Media test", description: "", kind: "page", indexable: false,
      blocks: [{ type: "text", title: "Peonies", body: "Seasonal stems.", ...(image && { image }) }],
    })
    const route = `/admin/florist/content/${handle}`
    const saved = await accepted(route, { action: "save", expected: null, document: document({ url: asset.url, alt: "Peonies" }) }, 200, admin())
    expect((await request(route, { action: "save", expected: saved.page.draft_id,
      document: document({ url: "https://evil.test/a.webp", alt: "x" }) }, admin())).status).toBe(400)

    const blocked = await request(`/admin/florist/media/${asset.id}`, undefined, admin(), "DELETE")
    expect(blocked.status).toBe(400)
    expect(blocked.data.message).toContain(handle)

    await accepted(route, { action: "save", expected: saved.page.draft_id, document: document() }, 200, admin())
    await accepted(`/admin/florist/media/${asset.id}`, undefined, 200, admin(), "DELETE")
    expect((await fetch(asset.url)).status).toBe(404)

    const audit = await accepted(`/admin/florist/audit?entity=florist_media_asset&entity_id=${asset.id}`, undefined, 200, admin())
    expect(audit.events.map((event: { action: string }) => event.action).sort())
      .toEqual(["media.deleted", "media.updated", "media.uploaded"])
  }, 60000)

  it("saves site settings with conflict detection and serves them to the storefront", async () => {
    const before = await accepted("/admin/florist/settings", undefined, 200, admin())
    const settings = {
      ...before.settings,
      announcement: { enabled: true, text: `Same-day delivery ${randomUUID().slice(0, 6)}`, link: { label: "Delivery", path: "/delivery" } },
      hours: [{ label: "Monday to Friday", value: "8am to 6pm" }],
      social: [{ network: "instagram", url: "https://instagram.example.test/flowers" }],
      header_links: [{ label: "Weddings", path: "/weddings" }],
    }
    expect((await request("/admin/florist/settings", { expected: before.updated_at,
      settings: { ...settings, header_links: [{ label: "Bad", path: "//evil.test" }] } }, admin())).status).toBe(400)
    expect((await request("/admin/florist/settings", { expected: before.updated_at,
      settings: { ...settings, social: [{ network: "instagram", url: "javascript:alert(1)" }] } }, admin())).status).toBe(400)

    const saved = await accepted("/admin/florist/settings", { expected: before.updated_at, settings }, 200, admin())
    expect((await request("/admin/florist/settings", { expected: before.updated_at, settings }, admin())).status).toBe(409)

    const published = await accepted("/store/florist/settings")
    expect(published.settings.announcement.text).toBe(settings.announcement.text)
    expect(published.settings.header_links).toEqual(settings.header_links)

    await accepted("/admin/florist/settings", { expected: saved.updated_at, settings: before.settings }, 200, admin())
  }, 30000)
})
