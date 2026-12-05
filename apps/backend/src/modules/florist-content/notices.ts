import type { ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { fulfilmentService } from "../florist-fulfillment/checkout"
import { isPaidFloristOrder } from "../florist-fulfillment/paid-order"
import { contentService } from "./documents"
import { mailConfigured, sendMail } from "./mail"
import { newsletterConfig, newsletterConfirmationLifetime, newsletterToken } from "./newsletter-token"

type Kind = "order_confirmed" | "order_ready" | "order_fulfilled" | "booking_rescheduled" | "enquiry_received" | "newsletter_confirm"
const orderSubject = {
  order_confirmed: "Your Flowers Center Toorak order is confirmed",
  order_ready: "Your Flowers Center Toorak order is ready",
  order_fulfilled: "Your Flowers Center Toorak order is complete",
  booking_rescheduled: "Your Flowers Center Toorak order has a new date",
}

export { mailConfigured }

// The event key deduplicates retries. Pass a suffix when one reference can legitimately
// produce several notices of the same kind, such as successive reschedules.
export async function queueNotice(scope: MedusaContainer, kind: Kind, reference: string, suffix?: string) {
  const service = contentService(scope)
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  const event_key = suffix ? `${kind}/${reference}/${suffix}` : `${kind}/${reference}`
  await locking.execute(`florist-notice:${event_key}`, async () => {
    if (!(await service.listFloristNotices({ event_key })).length) {
      await service.createFloristNotices({ kind, reference, event_key, next_attempt_at: new Date() })
    }
  })
}

export async function loadPaidBooking(scope: MedusaContainer, orderId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const [booking] = await fulfilmentService(scope).listFloristReservations({ order_id: orderId, state: "booked" })
  if (!booking) {
    return null
  }
  const { data: [order] } = await query.graph({
    entity: "order",
    fields: ["id", "status", "email", "display_id", "total", "currency_code",
      "payment_collections.currency_code", "payment_collections.captured_amount", "payment_collections.refunded_amount"],
    filters: { id: orderId },
  })
  if (!order || !isPaidFloristOrder(order)) {
    return null
  }
  return { booking, order }
}

export async function queueBookingNotices(scope: MedusaContainer, orderId: string) {
  const paid = await loadPaidBooking(scope, orderId)
  if (!paid) {
    return
  }
  await queueNotice(scope, "order_confirmed", orderId)
  if (paid.booking.operation === "ready") {
    await queueNotice(scope, "order_ready", orderId)
  }
  if (paid.booking.operation === "fulfilled") {
    await queueNotice(scope, "order_fulfilled", orderId)
  }
}

async function template(scope: MedusaContainer, kind: Kind, reference: string) {
  if (kind === "newsletter_confirm") {
    const config = newsletterConfig()
    const [contact] = await contentService(scope).listFloristSubscriptions({ id: reference, status: "pending" })
    if (!config || !contact || contact.terms_version !== config.version) return null
    const requestedAt = new Date(contact.requested_at)
    if (Date.now() - requestedAt.getTime() >= newsletterConfirmationLifetime) return null
    const confirm = `${config.origin}/au/newsletter/confirm#${newsletterToken(config.key, "confirm", contact.id, requestedAt)}`
    const unsubscribe = `${config.origin}/au/newsletter/unsubscribe#${newsletterToken(config.key, "unsubscribe", contact.id, requestedAt)}`
    return {
      email: contact.email, subject: "Confirm your Flowers Center Toorak newsletter subscription",
      text: `Confirm your subscription within 48 hours at ${confirm}\n\nTo stop these messages, use ${unsubscribe}`,
    }
  }
  if (kind === "enquiry_received") {
    const [enquiry] = await contentService(scope).listFloristEnquiries({ id: reference })
    return enquiry && enquiry.status !== "spam" && {
      email: enquiry.email, subject: "Flowers Center Toorak received your enquiry",
      text: "We received your enquiry. The store will use the contact details you provided to respond.",
    }
  }

  const paid = await loadPaidBooking(scope, reference)
  if (!paid?.order.email) {
    return null
  }
  const date = new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", dateStyle: "long" })
    .format(new Date(paid.booking.date))
  const pickup = paid.booking.quote.method === "pickup"
  const when = pickup ? `Pickup is booked for ${date} at ${paid.booking.slot} Melbourne time.`
    : `Delivery is booked for ${date}.`
  return {
    email: paid.order.email, subject: orderSubject[kind],
    text: `Order #${paid.order.display_id}\n${orderSubject[kind]}.\n${when}`,
  }
}

export async function deliverFloristNotices(scope: MedusaContainer) {
  if (!mailConfigured()) {
    return
  }
  const service = contentService(scope)
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  const batches = await service.listFloristNotices({
    status: "queued", next_attempt_at: { $lte: new Date() },
  }, { take: 25, order: { next_attempt_at: "ASC" } })
  for (const entry of batches) {
    await locking.execute(`florist-notice-delivery:${entry.id}`, async () => {
      const item = await service.retrieveFloristNotice(entry.id)
      const now = Date.now()
      if (item.status !== "queued" || new Date(item.next_attempt_at).getTime() > now) {
        return
      }

      const first = item.first_attempt_at ?? new Date(now)
      if (item.attempts >= 8 || now - new Date(first).getTime() >= 23 * 60 * 60_000) {
        await service.updateFloristNotices({ id: item.id, status: "needs_review", error_category: "retry_window_closed" })
        return
      }
      const message = await template(scope, item.kind, item.reference)
      if (!message) {
        await service.updateFloristNotices({ id: item.id, status: "needs_review", error_category: "source_unavailable" })
        return
      }

      const attempts = item.attempts + 1
      await service.updateFloristNotices({
        id: item.id, attempts, first_attempt_at: first,
        next_attempt_at: new Date(now + 2 ** (attempts - 1) * 60_000),
      })
      const response = await sendMail({ to: message.email, subject: message.subject, text: message.text }, item.event_key)
      if (response?.ok) {
        await service.updateFloristNotices({ id: item.id, status: "sent", sent_at: new Date(), error_category: null })
      } else {
        const permanent = response && response.status >= 400 && response.status < 500 &&
          ![409, 429].includes(response.status)
        await service.updateFloristNotices({
          id: item.id, status: permanent ? "needs_review" : "queued",
          error_category: response ? `http_${response.status}` : "transport_uncertain",
        })
      }
    })
  }
}
