import floristPasswordReset from "../../../subscribers/florist-password-reset"
import {
  adminResetEmail, adminResetLink, adminUrl, allowResetEmail, customerResetLink, resetIdempotencyKey, storefrontUrl,
} from "../password-reset"

describe("admin password reset links", () => {
  it("uses the Admin under the backend URL, or an explicit Admin URL", () => {
    expect(adminUrl({ NODE_ENV: "development" })).toBe("http://localhost:9000/app")
    expect(adminUrl({ MEDUSA_BACKEND_URL: "https://api.example.test/" })).toBe("https://api.example.test/app")
    expect(adminUrl({ FLORIST_ADMIN_URL: "https://admin.example.test/app/" })).toBe("https://admin.example.test/app")
  })

  it("refuses unsafe or non-HTTPS production addresses", () => {
    expect(adminUrl({ NODE_ENV: "production" })).toBeNull()
    expect(adminUrl({ NODE_ENV: "production", FLORIST_ADMIN_URL: "http://api.example.test/app" })).toBeNull()
    expect(adminUrl({ FLORIST_ADMIN_URL: "https://user:pw@api.example.test/app" })).toBeNull()
    expect(adminUrl({ FLORIST_ADMIN_URL: "not a url" })).toBeNull()
    expect(adminUrl({ NODE_ENV: "production", FLORIST_ADMIN_URL: "https://api.example.test/app" })).toBe("https://api.example.test/app")
  })

  it("builds the dashboard reset link with an encoded token and email", () => {
    const link = adminResetLink("a.b+c/d", "owner+shop@example.test", { FLORIST_ADMIN_URL: "https://api.example.test/app" })!
    const url = new URL(link)
    expect(url.origin + url.pathname).toBe("https://api.example.test/app/reset-password")
    expect(url.searchParams.get("token")).toBe("a.b+c/d")
    expect(url.searchParams.get("email")).toBe("owner+shop@example.test")
  })

  it("writes a plain email that names the expiry and keeps the token out of the key", () => {
    const message = adminResetEmail("owner@example.test", "https://api.example.test/app/reset-password?token=x")
    expect(message.to).toBe("owner@example.test")
    expect(message.text).toContain("15 minutes")
    expect(message.text).toContain("https://api.example.test/app/reset-password?token=x")
    expect(resetIdempotencyKey("secret-token")).not.toContain("secret-token")
    expect(resetIdempotencyKey("secret-token")).toBe(resetIdempotencyKey("secret-token"))
  })
})

describe("customer password reset links", () => {
  it("uses an HTTPS storefront origin in production", () => {
    expect(storefrontUrl({ NODE_ENV: "development" })).toBe("http://localhost:8000")
    expect(storefrontUrl({ NODE_ENV: "production" })).toBeNull()
    expect(storefrontUrl({ NODE_ENV: "production", FLORIST_STOREFRONT_URL: "http://shop.example.test" })).toBeNull()
    expect(storefrontUrl({ NODE_ENV: "production", FLORIST_STOREFRONT_URL: "https://shop.example.test/au" })).toBeNull()
    expect(storefrontUrl({ NODE_ENV: "production", FLORIST_NEWSLETTER_ORIGIN: "https://shop.example.test" })).toBe("https://shop.example.test")
  })

  it("puts the encoded token in the fragment and honours the default country", () => {
    const env = { FLORIST_STOREFRONT_URL: "https://shop.example.test", FLORIST_DEFAULT_COUNTRY: "nz" }
    expect(customerResetLink("a b", env)).toBe("https://shop.example.test/nz/reset-password#a%20b")
    expect(customerResetLink("x", { ...env, FLORIST_DEFAULT_COUNTRY: "../x" })).toBe("https://shop.example.test/au/reset-password#x")
  })

  it("limits emails per address within the window", () => {
    const now = 1_000_000
    for (let i = 0; i < 3; i++) expect(allowResetEmail("Limit@Example.test", now, 3)).toBe(true)
    expect(allowResetEmail("limit@example.test", now, 3)).toBe(false)
    expect(allowResetEmail("limit@example.test", now + 60 * 60_000, 3)).toBe(true)
  })
})

describe("password reset subscriber", () => {
  const original = { ...process.env }
  const realFetch = global.fetch
  const logs: string[] = []
  const logger = { info: (m: string) => logs.push(`info ${m}`), warn: (m: string) => logs.push(`warn ${m}`), error: (m: string) => logs.push(`error ${m}`) }
  const container = { resolve: () => logger }
  const run = (data: { entity_id: string; actor_type: string; token: string }) =>
    floristPasswordReset({ event: { data, name: "auth.password_reset" }, container } as never)

  beforeEach(() => {
    logs.splice(0)
    process.env = {
      ...original, FLORIST_MAIL_ENABLED: "true", RESEND_API_KEY: "re_test", FLORIST_MAIL_FROM: "Shop <shop@example.test>",
      FLORIST_ADMIN_URL: "https://api.example.test/app",
    }
  })
  afterEach(() => {
    process.env = { ...original }
    global.fetch = realFetch
  })

  it("emails Admin users once with the reset link and never logs the token", async () => {
    const calls: { headers: Record<string, string>; body: { to: string[]; text: string; from: string } }[] = []
    global.fetch = (async (_url: string, init: { headers: Record<string, string>; body: string }) => {
      calls.push({ headers: init.headers, body: JSON.parse(init.body) })
      return new Response("{}", { status: 200 })
    }) as never
    await run({ entity_id: "admin@example.test", actor_type: "user", token: "tok-123" })
    expect(calls).toHaveLength(1)
    expect(calls[0].body.to).toEqual(["admin@example.test"])
    expect(calls[0].body.from).toBe("Shop <shop@example.test>")
    expect(calls[0].body.text).toContain("https://api.example.test/app/reset-password?token=tok-123")
    expect(calls[0].headers["idempotency-key"]).not.toContain("tok-123")
    expect(logs.join("\n")).not.toContain("tok-123")
  })

  it("emails customers a storefront link with the token after #", async () => {
    const bodies: { to: string[]; text: string }[] = []
    global.fetch = (async (_url: string, init: { body: string }) => { bodies.push(JSON.parse(init.body)); return new Response("{}") }) as never
    process.env.FLORIST_STOREFRONT_URL = "https://shop.example.test"
    await run({ entity_id: "buyer@example.test", actor_type: "customer", token: "tok.456" })
    expect(bodies).toHaveLength(1)
    expect(bodies[0].to).toEqual(["buyer@example.test"])
    expect(bodies[0].text).toContain("https://shop.example.test/au/reset-password#tok.456")
  })

  it("ignores other actors and reports missing configuration", async () => {
    let called = 0
    global.fetch = (async () => { called++; return new Response("{}") }) as never
    await run({ entity_id: "x@example.test", actor_type: "vendor", token: "t" })
    process.env.FLORIST_MAIL_ENABLED = "false"
    await run({ entity_id: "config@example.test", actor_type: "user", token: "t" })
    process.env.FLORIST_MAIL_ENABLED = "true"
    process.env.NODE_ENV = "production"
    process.env.FLORIST_ADMIN_URL = "http://api.example.test/app"
    await run({ entity_id: "config@example.test", actor_type: "user", token: "t" })
    delete process.env.FLORIST_STOREFRONT_URL
    delete process.env.FLORIST_NEWSLETTER_ORIGIN
    await run({ entity_id: "config@example.test", actor_type: "customer", token: "t" })
    expect(called).toBe(0)
    expect(logs).toEqual([
      expect.stringMatching(/^warn .*email is disabled/),
      expect.stringMatching(/^error .*FLORIST_ADMIN_URL/),
      expect.stringMatching(/^error .*FLORIST_STOREFRONT_URL/),
    ])
  })

  it("stops sending after five requests for one address in an hour", async () => {
    let called = 0
    global.fetch = (async () => { called++; return new Response("{}") }) as never
    for (let i = 0; i < 7; i++) {
      await run({ entity_id: "flood@example.test", actor_type: "customer", token: `t${i}` })
    }
    expect(called).toBe(5)
    expect(logs.at(-1)).toMatch(/too many requests/)
  })

  it("retries server errors but not a refused message", async () => {
    let called = 0
    global.fetch = (async () => { called++; return new Response("{}", { status: called < 2 ? 503 : 200 }) }) as never
    await run({ entity_id: "retry@example.test", actor_type: "user", token: "t" })
    expect(called).toBe(2)
    called = 0
    global.fetch = (async () => { called++; return new Response("{}", { status: 422 }) }) as never
    await run({ entity_id: "refused@example.test", actor_type: "user", token: "t" })
    expect(called).toBe(1)
    expect(logs.at(-1)).toMatch(/refused by Resend \(HTTP 422\)/)
  })
})
