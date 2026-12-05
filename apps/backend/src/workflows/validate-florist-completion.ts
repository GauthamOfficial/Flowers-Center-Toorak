import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MathBN, MedusaError } from "@medusajs/framework/utils"
import { checkoutChannel } from "../lib/florist-cart-grant"
import { requirePreparedCart, type CheckoutCart } from "../modules/florist-fulfillment/checkout"

completeCartWorkflow.hooks.validate(async ({ cart: nativeCart }, { container }) => {
  const cart = nativeCart as unknown as CheckoutCart
  if (!checkoutChannel() || cart.sales_channel_id !== checkoutChannel()) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: existing } = await query.graph({
    entity: "order_cart",
    fields: ["order_id"],
    filters: { cart_id: cart.id },
  })
  if (existing.length) {
    // The native workflow returns the existing order for an already-completed cart.
    return
  }

  const hold = await requirePreparedCart(container, cart)
  if (hold.state !== "payment_pending") {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Prepare a payment for this delivery selection.")
  }
  const sessions = cart.payment_collection?.payment_sessions ?? []
  if (sessions.length !== 1 || sessions.some((session) =>
    session.currency_code !== cart.currency_code || !MathBN.eq(session.amount ?? 0, cart.total ?? 0)
  )) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "The current checkout requires one matching payment session.")
  }
})
