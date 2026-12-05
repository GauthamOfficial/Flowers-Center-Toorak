import type { ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { fulfilmentService } from "../modules/florist-fulfillment/checkout"
import { reconcileBooking } from "../modules/florist-fulfillment/reconcile"

export default async function reconcileFloristOrders(container: MedusaContainer) {
  const service = fulfilmentService(container)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const locking = container.resolve<ILockingModule>(Modules.LOCKING)
  const now = new Date()
  const reservations = await service.listFloristReservations({
    state: ["held", "payment_pending"],
    expires_at: { $lte: now },
  }, { take: 100, order: { expires_at: "ASC" } })
  for (const reservation of reservations) {
    const { data: [link] } = reservation.state === "payment_pending"
      ? await query.graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: reservation.cart_id } })
      : { data: [] }
    if (link?.order_id) {
      await reconcileBooking(container, link.order_id)
    }
    await locking.execute(`florist-reservation:${reservation.cart_id}`, async () => {
      const current = await service.retrieveFloristReservation(reservation.id)
      if (new Date(current.expires_at) > now || current.state === "booked") {
        return
      }
      if (current.state === "held" || current.state === "payment_pending") {
        await service.updateFloristReservations({
          id: current.id, state: current.state === "held" ? "released" : "exception",
        })
      }
    })
  }
}

export const config = { name: "reconcile-florist-orders", schedule: "*/5 * * * *" }
