import { createHash } from "node:crypto"
import type { MailMessage } from "./mail"

/** Medusa issues reset tokens that expire after 15 minutes. */
export const resetLifetimeMinutes = 15

/**
 * The Admin is served at `/app` on the backend. FLORIST_ADMIN_URL overrides it
 * when the Admin has its own address. Production links must use HTTPS.
 */
export function adminUrl(env: NodeJS.ProcessEnv = process.env) {
  const base = (env.FLORIST_ADMIN_URL || `${(env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")}/app`)
    .replace(/\/+$/, "")
  if (!URL.canParse(base)) {
    return null
  }
  const url = new URL(base)
  if (url.username || url.password || url.search || url.hash) {
    return null
  }
  if (env.NODE_ENV === "production" && url.protocol !== "https:") {
    return null
  }
  return base
}

export function adminResetLink(token: string, email: string, env: NodeJS.ProcessEnv = process.env) {
  const base = adminUrl(env)
  if (!base) {
    return null
  }
  const params = new URLSearchParams({ token, email })
  return `${base}/reset-password?${params.toString()}`
}

export function adminResetEmail(email: string, link: string): MailMessage {
  return {
    to: email,
    subject: "Reset your Flowers Center Toorak Admin password",
    text: [
      "Someone asked to reset the password for this Flowers Center Toorak Admin account.",
      "",
      `Choose a new password within ${resetLifetimeMinutes} minutes:`,
      link,
      "",
      "If you did not ask for this, ignore this email. Your password stays the same.",
      "Never forward this link: anyone who opens it can change your password.",
    ].join("\n"),
  }
}

/** A stable key per token, so the token itself is never sent anywhere but the email. */
export const resetIdempotencyKey = (token: string) =>
  `admin-password-reset/${createHash("sha256").update(token).digest("hex").slice(0, 40)}`

/**
 * Storefront origin for customer links. Falls back to the newsletter origin,
 * and to the local storefront outside production. Production links must use HTTPS.
 */
export function storefrontUrl(env: NodeJS.ProcessEnv = process.env) {
  const configured = env.FLORIST_STOREFRONT_URL || env.FLORIST_NEWSLETTER_ORIGIN ||
    (env.NODE_ENV === "production" ? "" : "http://localhost:8000")
  if (!configured || !URL.canParse(configured)) {
    return null
  }
  const url = new URL(configured)
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    return null
  }
  if (env.NODE_ENV === "production" && url.protocol !== "https:") {
    return null
  }
  return url.origin
}

/** The token goes after `#`, so browsers never send it to a server, a log or another site. */
export function customerResetLink(token: string, env: NodeJS.ProcessEnv = process.env) {
  const origin = storefrontUrl(env)
  const country = /^[a-z]{2}$/.test(env.FLORIST_DEFAULT_COUNTRY ?? "") ? env.FLORIST_DEFAULT_COUNTRY : "au"
  return origin ? `${origin}/${country}/reset-password#${encodeURIComponent(token)}` : null
}

export function customerResetEmail(email: string, link: string): MailMessage {
  return {
    to: email,
    subject: "Reset your Flowers Center Toorak password",
    text: [
      "We received a request to reset the password for your Flowers Center Toorak account.",
      "",
      `Choose a new password within ${resetLifetimeMinutes} minutes:`,
      link,
      "",
      "If you did not ask for this, ignore this email. Your password stays the same.",
    ].join("\n"),
  }
}

const recentRequests = new Map<string, number[]>()

/**
 * Limits reset emails per address so the form cannot be used to flood an
 * inbox. Kept in memory: events are handled by the single worker process.
 */
export function allowResetEmail(email: string, now = Date.now(), limit = 5, windowMs = 60 * 60_000) {
  const key = email.trim().toLowerCase()
  const recent = (recentRequests.get(key) ?? []).filter((time) => now - time < windowMs)
  if (recent.length >= limit) {
    recentRequests.set(key, recent)
    return false
  }
  recent.push(now)
  recentRequests.set(key, recent)
  if (recentRequests.size > 10_000) {
    const oldest = recentRequests.keys().next().value
    if (oldest) recentRequests.delete(oldest)
  }
  return true
}
