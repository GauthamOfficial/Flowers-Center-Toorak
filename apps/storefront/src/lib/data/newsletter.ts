"use server"

import { sdk } from "@lib/config"

export async function subscribeToNewsletter(_state: { ok: boolean; message: string }, data: FormData) {
  if (process.env.FLORIST_NEWSLETTER_ENABLED !== "true") {
    return { ok: false, message: "Newsletter sign-up is unavailable." }
  }
  try {
    await sdk.client.fetch("/store/florist/newsletter", {
      method: "POST",
      body: {
        email: String(data.get("email") ?? ""),
        consent: data.get("consent") === "yes",
        website: String(data.get("website") ?? ""),
      },
      cache: "no-store",
    })
    return { ok: true, message: "Check your inbox for a confirmation link." }
  } catch {
    return { ok: false, message: "Check your email and consent, then try again." }
  }
}

export async function actOnNewsletterLink(action: "confirm" | "unsubscribe", token: string) {
  if ((action !== "confirm" && action !== "unsubscribe") || !token || token.length > 144) {
    return { ok: false, message: "This newsletter link is invalid or expired." }
  }
  try {
    await sdk.client.fetch(`/store/florist/newsletter/${action}`, {
      method: "POST", body: { token }, cache: "no-store",
    })
    return { ok: true, message: action === "confirm" ? "Your subscription is confirmed." : "You have unsubscribed." }
  } catch {
    return { ok: false, message: "This newsletter link is invalid or expired." }
  }
}
