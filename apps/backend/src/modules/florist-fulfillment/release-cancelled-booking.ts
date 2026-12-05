import type { ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MathBN, MedusaError, Modules } from "@medusajs/framework/utils"
import { fulfilmentService } from "./checkout"
import { melbourneNow } from "./rules"

export async function releaseCancelledBooking(
  scope: MedusaContainer, input: { reservationId: string; ownerId: string; reason: string }
) {
  const service = fulfilmentService(scope)
  const reservation = await service.retrieveFloristReservation(input.reservationId)
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  return locking.execute(`florist-reservation:${reservation.cart_id}`, async () => {
    const booking = await service.retrieveFloristReservation(reservation.id)
    if (booking.state === "released" && booking.recovery?.type === "native_cancellation") return booking
    const today = melbourneNow()
    if (!["booked", "exception"].includes(booking.state) || booking.operation === "fulfilled" ||
        booking.date < today.date || booking.date === today.date && booking.slot <= today.time) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "This booking is no longer eligible for a capacity release.")
    }
    const query = scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: [link] } = await query.graph({
      entity: "order_cart", fields: ["order_id"], filters: { cart_id: booking.cart_id },
    })
    if (!link?.order_id || (booking.order_id && booking.order_id !== link.order_id)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "The native order has not been reconciled.")
    }
    const { data: [order] } = await query.graph({
      entity: "order", filters: { id: link.order_id }, fields: [
        "id", "status", "total", "currency_code", "payment_collections.id",
        "payment_collections.status", "payment_collections.currency_code",
        "payment_collections.payments.id", "payment_collections.payments.canceled_at",
        "payment_collections.payments.captures.amount",
        "payment_collections.payments.refunds.amount", "payment_collections.payments.refunds.status",
      ],
    })
    if (!order || order.status !== "canceled") {
      throw new MedusaError(MedusaError.Types.CONFLICT, "Cancel the native order before releasing capacity.")
    }
    const collections = (order.payment_collections ?? []).filter((collection) => collection != null)
    const payments = collections.flatMap((collection) => (collection.payments ?? []).filter((payment) => payment != null))
    const settled = payments.every((payment) => {
      const captured = MathBN.sum(...(payment.captures ?? []).map((capture) => capture?.amount ?? 0))
      const refunds = (payment.refunds ?? []).filter((refund) => refund != null)
      const refunded = MathBN.sum(...refunds.filter((refund) => refund.status === "succeeded").map((refund) => refund.amount))
      return refunds.every((refund) => refund.status !== "pending") &&
        (MathBN.gt(captured, 0) ? MathBN.gte(refunded, captured) : Boolean(payment.canceled_at))
    })
    if ((!payments.length && MathBN.gt(order.total ?? 0, 0)) || !settled ||
        collections.some((collection) => collection.status !== "canceled" || collection.currency_code !== order.currency_code)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "Payment cancellation or full refund has not been confirmed.")
    }
    return service.updateFloristReservations({
      id: booking.id, order_id: order.id, state: "released",
      recovery: { type: "native_cancellation", actor: input.ownerId, at: new Date().toISOString(), reason: input.reason },
    })
  })
}
