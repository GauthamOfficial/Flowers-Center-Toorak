import type {
  AuthenticatedMedusaRequest, MedusaNextFunction, MedusaRequest, MedusaResponse,
} from "@medusajs/framework/http"
import type { ILockingModule } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { assertCartGrant, checkoutChannel } from "./florist-cart-grant"
import { confirmFloristInventory, fulfilmentService, readCheckoutCart, requirePreparedCart } from "../modules/florist-fulfillment/checkout"
import { STRIPE_TEST_PROVIDER_ID, SYSTEM_PAYMENT_PROVIDER_ID } from "./stripe-test-config"

export async function protectFloristPayment(
  req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction
) {
  if (!checkoutChannel()) {
    return next()
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({
    entity: "cart_payment_collection",
    fields: ["cart_id"],
    filters: { payment_collection_id: req.params.id },
  })
  if (!links.length) {
    return next()
  }
  const cart = await readCheckoutCart(req.scope, { id: links[0].cart_id })
  if (cart.sales_channel_id !== checkoutChannel()) {
    return next()
  }
  assertCartGrant(cart.id, req.get("x-florist-cart-grant"))

  if (req.params.session_id) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This payment session cannot be edited.")
  }
  const body = req.body as { provider_id?: unknown; data?: unknown } | undefined
  const provider = process.env.STRIPE_TEST_SECRET_KEY ? STRIPE_TEST_PROVIDER_ID
    : process.env.NODE_ENV === "production" ? undefined : SYSTEM_PAYMENT_PROVIDER_ID
  if (!provider || !body || body.provider_id !== provider || body.data !== undefined) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Select an available payment method.")
  }

  const locking = req.scope.resolve<ILockingModule>(Modules.LOCKING)
  await locking.execute(`florist-reservation:${cart.id}`, async () => {
    const current = await readCheckoutCart(req.scope, { id: cart.id })
    const hold = await requirePreparedCart(req.scope, current)
    if (hold.state !== "held" || current.payment_collection?.payment_sessions?.length) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "This cart already has a payment attempt.")
    }
    if (typeof hold.quote.location_id !== "string") {
      throw new MedusaError(MedusaError.Types.CONFLICT, "The checkout has no stock location.")
    }
    await confirmFloristInventory(req.scope, current, hold.quote.location_id)
    await fulfilmentService(req.scope).updateFloristReservations({
      id: hold.id, state: "payment_pending",
      expires_at: new Date(Date.now() + 60 * 60_000),
    })
  })
  next()
}

export async function protectFloristCompletion(
  req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction
) {
  if (checkoutChannel()) {
    const cart = await readCheckoutCart(req.scope, { id: req.params.id })
    if (cart.sales_channel_id === checkoutChannel()) {
      assertCartGrant(cart.id, req.get("x-florist-cart-grant"))
    }
  }
  next()
}

export async function protectFloristOrder(
  req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction
) {
  const channel = checkoutChannel()
  if (!channel) {
    return next()
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [order] } = await query.graph({
    entity: "order",
    fields: ["sales_channel_id", "customer_id"],
    filters: { id: req.params.id },
  })
  if (order?.sales_channel_id !== channel) {
    return next()
  }

  res.setHeader("Cache-Control", "private, no-store")
  const actor = (req as Partial<AuthenticatedMedusaRequest>).auth_context
  if (actor?.actor_type === "customer" && actor.actor_id && actor.actor_id === order.customer_id) {
    return next()
  }
  const grant = req.get("x-florist-order-grant")
  if (!grant) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found.")
  }
  assertCartGrant(req.params.id, grant)
  next()
}
