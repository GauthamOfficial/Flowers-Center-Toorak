import { createHmac, timingSafeEqual } from "node:crypto"

export type NewsletterAction = "confirm" | "unsubscribe"
const day = 86_400_000
export const newsletterConfirmationLifetime = 2 * day

export function newsletterConfig(env: NodeJS.ProcessEnv = process.env) {
  const key = env.FLORIST_NEWSLETTER_KEY
  const version = env.FLORIST_NEWSLETTER_CONSENT_VERSION
  const configured = env.FLORIST_NEWSLETTER_ORIGIN
  if (env.FLORIST_NEWSLETTER_ENABLED !== "true" || !key || key.length < 32 || !version?.trim() || version.length > 100 || !configured ||
      !URL.canParse(configured)) return null
  const origin = new URL(configured)
  if (origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/" ||
      (origin.protocol !== "https:" && !(env.NODE_ENV !== "production" && origin.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(origin.hostname)))) return null
  if (env.NODE_ENV === "production" && (env.FLORIST_MAIL_ENABLED !== "true" || !env.RESEND_API_KEY || !env.FLORIST_MAIL_FROM)) {
    return null
  }
  return { key, version, origin: origin.origin }
}

export function newsletterToken(key: string, action: NewsletterAction, id: string, requestedAt: Date) {
  const expiry = action === "confirm" ? Math.floor((requestedAt.getTime() + newsletterConfirmationLifetime) / 1000) : 0
  const body = `${id}.${expiry}`
  const signature = createHmac("sha256", key).update(`newsletter.${action}.${body}`).digest("hex")
  return `${body}.${signature}`
}

export function verifyNewsletterToken(key: string, action: NewsletterAction, token: string, now = new Date()) {
  const parts = token.match(/^(flsub_[a-z0-9]+)\.(\d{1,12})\.([a-f0-9]{64})$/i)
  if (!parts || (action === "confirm" ? Number(parts[2]) <= Math.floor(now.getTime() / 1000) : parts[2] !== "0")) return null
  const [, id, expiry, signature] = parts
  const expected = createHmac("sha256", key).update(`newsletter.${action}.${id}.${expiry}`).digest()
  return timingSafeEqual(expected, Buffer.from(signature, "hex")) ? id : null
}
