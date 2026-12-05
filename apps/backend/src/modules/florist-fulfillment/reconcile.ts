import type { ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { fulfilmentService } from "./checkout"

export async function reconcileBooking(scope: MedusaContainer, orderId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [link] } = await query.graph({
    entity: "order_cart", fields: ["cart_id"],
    filters: { order_id: orderId },
  })
  if (!link?.cart_id) {
    return
  }
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  await locking.execute(`florist-reservation:${link.cart_id}`, async () => {
    const service = fulfilmentService(scope)
    const [hold] = await service.listFloristReservations({
      cart_id: link.cart_id, state: ["payment_pending", "exception", "booked"],
    })
    if (!hold || hold.state === "booked") {
      return
    }
    const { data: [order] } = await query.graph({
      entity: "order",
      fields: ["id", "status", "payment_collections.status", "payment_collections.payments.id", "payment_collections.payments.canceled_at"],
      filters: { id: orderId },
    })
    if (order && order.status !== "canceled" && order.payment_collections?.some((collection) =>
      collection?.payments?.some((payment) => payment?.id && !payment.canceled_at)
    )) {
      await service.updateFloristReservations({ id: hold.id, order_id: orderId, state: "booked" })
    }
  })
}
