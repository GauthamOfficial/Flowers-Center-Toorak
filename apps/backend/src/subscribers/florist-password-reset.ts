import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { mailConfigured, sendMail } from "../modules/florist-content/mail"
import {
  adminResetEmail, adminResetLink, allowResetEmail, customerResetEmail, customerResetLink, resetIdempotencyKey,
} from "../modules/florist-content/password-reset"

type PasswordReset = { entity_id: string; actor_type: string; token: string }

/**
 * Emails the reset link when an Admin user or a store customer asks to reset
 * their password. Sent at once because the token expires after 15 minutes.
 * The token is never stored or logged.
 */
export default async function floristPasswordReset({ event: { data }, container }: SubscriberArgs<PasswordReset>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const admin = data.actor_type === "user"
  if (!admin && data.actor_type !== "customer") {
    return
  }
  const who = admin ? "An Admin" : "A customer"
  if (!mailConfigured()) {
    logger.warn(`${who} password reset was requested, but email is disabled. Set FLORIST_MAIL_ENABLED, RESEND_API_KEY and FLORIST_MAIL_FROM.`)
    return
  }
  const link = admin ? adminResetLink(data.token, data.entity_id) : customerResetLink(data.token)
  if (!link) {
    logger.error(`${who} password reset was requested, but the ${admin ? "Admin URL is missing or not HTTPS. Set FLORIST_ADMIN_URL" : "storefront URL is missing or not HTTPS. Set FLORIST_STOREFRONT_URL"}.`)
    return
  }
  if (!allowResetEmail(`${data.actor_type}:${data.entity_id}`)) {
    logger.warn(`${who} password reset email was skipped: too many requests for one address in the last hour.`)
    return
  }
  const message = admin ? adminResetEmail(data.entity_id, link) : customerResetEmail(data.entity_id, link)
  const key = resetIdempotencyKey(data.token)
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = await sendMail(message, key)
    if (response?.ok) {
      logger.info(`Sent ${admin ? "an Admin" : "a customer"} password reset email.`)
      return
    }
    // Client errors other than rate limits will not succeed on retry.
    if (response && response.status >= 400 && response.status < 500 && response.status !== 429) {
      logger.error(`The password reset email was refused by Resend (HTTP ${response.status}).`)
      return
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000))
  }
  logger.error("The password reset email could not be sent. The person can request a new link.")
}

export const config: SubscriberConfig = { event: "auth.password_reset" }
