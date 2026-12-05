import { newsletterConfig, newsletterToken, verifyNewsletterToken } from "../newsletter-token"

const key = "test-key-".repeat(4)
const requestAt = new Date("2026-10-05T01:30:00Z")
const record = "flsub_abc123"

it("binds confirmation to its purpose and rejects changes and expiry", () => {
  const token = newsletterToken(key, "confirm", record, requestAt)
  expect(verifyNewsletterToken(key, "confirm", token, requestAt)).toBe(record)
  expect(verifyNewsletterToken(key, "unsubscribe", token, requestAt)).toBeNull()
  expect(verifyNewsletterToken(key, "confirm", token.replace(record, "flsub_other"), requestAt)).toBeNull()
  expect(verifyNewsletterToken(key, "confirm", token, new Date("2026-10-07T01:30:00Z"))).toBeNull()
})

it("accepts a persistent unsubscribe link for the original consent record only", () => {
  const token = newsletterToken(key, "unsubscribe", record, requestAt)
  const later = new Date("2030-01-01T00:00:00Z")
  expect(verifyNewsletterToken(key, "unsubscribe", token, later)).toBe(record)
  expect(verifyNewsletterToken(key, "confirm", token, later)).toBeNull()
})

it("requires an approved origin and configured transactional mail in production", () => {
  const env = {
    NODE_ENV: "production", FLORIST_NEWSLETTER_ENABLED: "true", FLORIST_NEWSLETTER_KEY: key,
    FLORIST_NEWSLETTER_CONSENT_VERSION: "test", FLORIST_NEWSLETTER_ORIGIN: "https://store.example.invalid",
  }
  expect(newsletterConfig(env)).toBeNull()
  const configured = { ...env, FLORIST_MAIL_ENABLED: "true", RESEND_API_KEY: "synthetic", FLORIST_MAIL_FROM: "flowers@example.invalid" }
  expect(newsletterConfig(configured)).toMatchObject({ origin: "https://store.example.invalid", version: "test" })
  expect(newsletterConfig({ ...configured, FLORIST_NEWSLETTER_ORIGIN: "http://store.example.invalid" })).toBeNull()
})
