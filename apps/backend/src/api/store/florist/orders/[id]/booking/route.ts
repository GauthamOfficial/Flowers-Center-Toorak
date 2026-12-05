import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MathBN } from "@medusajs/framework/utils"
import { assertCartGrant } from "../../../../../../lib/florist-cart-grant"
import { fulfilmentService } from "../../../../../../modules/florist-fulfillment/checkout"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const orderId = req.params.id
  assertCartGrant(orderId, req.get("x-florist-order-grant"))
  res.setHeader("Cache-Control", "private, no-store")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [link] } = await query.graph({
    entity: "order_cart", fields: ["cart_id"], filters: { order_id: orderId },
  })
  if (!link) {
    res.json({ status: "pending" })
    return
  }
  const service = fulfilmentService(req.scope)
  const [booking] = await service.listFloristReservations({ cart_id: link.cart_id, order_id: orderId })
  if (!booking || booking.state !== "booked") {
    res.json({ status: "pending" })
    return
  }
  const { data: [order] } = await query.graph({
    entity: "order",
    fields: ["id", "status", "currency_code", "total", "payment_collections.captured_amount",
      "payment_collections.currency_code", "payment_collections.payments.canceled_at"],
    filters: { id: orderId },
  })
  const captured = order?.status !== "canceled" && order?.payment_collections?.some((collection) =>
    collection?.currency_code === order.currency_code &&
    MathBN.eq(collection?.captured_amount ?? 0, order.total ?? 0) &&
    collection?.payments?.some((payment) => payment && !payment.canceled_at)
  )
  res.json({
    status: order && order.status !== "canceled" &&
      (captured || process.env.NODE_ENV !== "production" && !process.env.STRIPE_TEST_SECRET_KEY)
      ? "confirmed" : "pending",
    date: booking.date, slot: booking.slot, method: booking.quote.method,
  })
}
