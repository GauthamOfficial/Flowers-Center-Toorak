import type { MedusaContainer } from "@medusajs/framework/types"
import { deliverFloristNotices, mailConfigured, queueBookingNotices } from "../modules/florist-content/notices"
import { fulfilmentService } from "../modules/florist-fulfillment/checkout"

export default async function floristNotifications(container: MedusaContainer) {
  if (!mailConfigured()) {
    return
  }
  const service = fulfilmentService(container)
  const bookings = await service.listFloristReservations({
    state: "booked", updated_at: { $gte: new Date(Date.now() - 7 * 86_400_000) },
  }, { take: 200, order: { updated_at: "DESC" } })
  for (const booking of bookings) {
    if (booking.order_id) {
      await queueBookingNotices(container, booking.order_id)
    }
  }
  await deliverFloristNotices(container)
}

export const config = { name: "florist-notifications", schedule: "*/2 * * * *" }
