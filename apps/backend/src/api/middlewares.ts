import {
  allowFields,
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  errorHandler,
  validateAndTransformBody,
  type AuthenticatedMedusaRequest,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http"
import { floristProfileInput } from "../modules/florist-catalogue/profile-input"
import { z } from "@medusajs/framework/zod"
import { deliveryRequest } from "../modules/florist-fulfillment/rules"
import { deliveryDetails } from "../modules/florist-fulfillment/delivery-details"
import { protectFloristCompletion, protectFloristOrder, protectFloristPayment } from "../lib/florist-checkout-middleware"
import { protectGiftLine, reserveGiftMetadata } from "../lib/florist-gift-middleware"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

const coreErrorHandler = errorHandler()

/**
 * Medusa replaces every CONFLICT message with a generic "conflicted with
 * another request" text. Florist rules use CONFLICT for business states such
 * as "This cart already has a payment attempt", so keep their own message.
 * Everything else, including database transaction conflicts, uses Medusa's handler.
 */
function floristErrorHandler(error: unknown, req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction): void {
  const err = error as { type?: string; message?: unknown } | null
  if (err?.type === MedusaError.Types.CONFLICT && typeof err.message === "string" && err.message) {
    req.scope?.resolve(ContainerRegistrationKeys.LOGGER)?.info(`Conflict at ${req.path}: ${err.message}`)
    res.status(409).json({ type: MedusaError.Types.CONFLICT, code: "invalid_state_error", message: err.message })
    return
  }
  coreErrorHandler(error, req, res, next)
}

function requireFloristOwner(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const owner = process.env.FLORIST_OWNER_USER_ID
  const actor = (req as Partial<AuthenticatedMedusaRequest>).auth_context
  if (!owner || actor?.actor_type !== "user" || actor.actor_id !== owner) {
    res.status(403).json({ message: "This action requires the configured store owner." })
    return
  }
  next()
}

export default defineMiddlewares({
  errorHandler: floristErrorHandler,
  routes: [
    {
      method: ["POST"],
      matcher: "/store/carts",
      middlewares: [reserveGiftMetadata],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/line-items",
      middlewares: [reserveGiftMetadata],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/line-items/:line_id",
      middlewares: [reserveGiftMetadata, protectGiftLine],
    },
    {
      method: ["DELETE"],
      matcher: "/store/carts/:id/line-items/:line_id",
      middlewares: [protectGiftLine],
    },
    {
      method: ["POST"],
      matcher: "/store/florist/carts/:id/gifts",
      middlewares: [validateAndTransformBody(z.strictObject({
        group_id: z.uuid(),
        variant_id: z.string().regex(/^variant_[a-z0-9]+$/i).max(64),
        quantity: z.number().int().min(1).max(100),
        gift_variant_ids: z.array(z.string().regex(/^variant_[a-z0-9]+$/i).max(64)).min(1).max(30)
          .refine((ids) => new Set(ids).size === ids.length, "Choose each gift once."),
      }))],
    },
    {
      method: ["GET"],
      matcher: "/admin/florist/operations",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/florist/fulfillment",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET"],
      matcher: "/admin/florist/fulfillment/preparation",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/florist/content/:handle",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/florist/enquiries",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/florist/reviews",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET"],
      matcher: "/admin/florist/audit",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET"],
      matcher: "/admin/florist/reports",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/florist/redirects",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/florist/media",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST", "DELETE"],
      matcher: "/admin/florist/media/:id",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/florist/settings",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["POST"],
      matcher: "/store/florist/reviews",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      method: ["POST"],
      matcher: "/store/florist/availability",
      middlewares: [validateAndTransformBody(deliveryRequest)],
    },
    {
      method: ["POST"],
      matcher: "/store/florist/carts/:id/quote",
      middlewares: [validateAndTransformBody(z.strictObject({
        request: deliveryRequest,
        shipping_option_id: z.string().min(1).max(80),
      }))],
    },
    {
      method: ["POST"],
      matcher: "/store/florist/carts/:id/prepare",
      middlewares: [validateAndTransformBody(z.strictObject({
        request: deliveryRequest,
        shipping_option_id: z.string().min(1).max(80).optional(),
        review_token: z.string().regex(/^[0-9a-f]{64}$/).optional(),
        slot: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
        terms_version: z.string().trim().min(1).max(100),
        gift_message: z.string().trim().max(250).nullable(),
        anonymous_gift: z.boolean(),
        delivery_details: deliveryDetails.nullish(),
      }))],
    },
    {
      method: ["POST"],
      matcher: "/store/payment-collections/:id/payment-sessions",
      middlewares: [protectFloristPayment],
    },
    {
      method: ["POST"],
      matcher: "/store/payment-collections/:id/payment-sessions/:session_id",
      middlewares: [protectFloristPayment],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/complete",
      middlewares: [protectFloristCompletion],
    },
    {
      method: ["GET"],
      matcher: "/store/orders/:id",
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
        protectFloristOrder,
      ],
    },
    {
      matcher: "/store/products",
      middlewares: [
        allowFields(
          "florist_product_profile",
          "florist_product_profile.flower_types",
          "florist_product_profile.occasions",
          "florist_product_profile.colours",
          "florist_product_profile.care_instructions",
          "florist_product_profile.seasonal_substitution_notes",
          "florist_product_profile.gift_only"
        ),
      ],
    },
    {
      method: ["GET", "POST"],
      matcher: "/admin/products/:id/florist-profile",
      middlewares: [authenticate("user", ["session", "bearer"]), requireFloristOwner],
    },
    {
      method: ["POST"],
      matcher: "/admin/products/:id/florist-profile",
      middlewares: [validateAndTransformBody(floristProfileInput)],
    },
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: { product: true },
        }),
      ],
    },
  ],
})
