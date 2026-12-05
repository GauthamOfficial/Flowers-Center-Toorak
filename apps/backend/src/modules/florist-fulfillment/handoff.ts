import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordAudit } from "../florist-audit/record"
import { loadPaidBooking } from "../florist-content/notices"
import { isApprovedMediaUrl } from "../florist-content/media-url"
import { fulfilmentService } from "./checkout"

const optionalText = (max: number) => z.string().trim().max(max).optional().transform((value) => value || undefined)

export const handoffInput = z.strictObject({
  courier: z.string().trim().min(1).max(80),
  driver: optionalText(80),
  reference: optionalText(120),
  tracking_url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(400)]).optional()
    .transform((value) => value || undefined),
  notes: optionalText(500),
})

export const deliveryInput = z.strictObject({
  received_by: optionalText(80),
  left_at: optionalText(120),
  photo_url: z.union([z.literal(""), z.string().max(800).refine((url) => isApprovedMediaUrl(url), "Upload the photo again.")])
    .optional().transform((value) => value || undefined),
  notes: optionalText(500),
}).refine((value) => Boolean(value.received_by || value.left_at), "Record who received the order or where it was left.")

export type Handoff = z.infer<typeof handoffInput> & { handed_over_at: string; handed_over_by: string }
export type DeliveryProof = z.infer<typeof deliveryInput> & { delivered_at: string; recorded_by: string }

type Quote = { method?: string } | null

async function readyBooking(scope: MedusaContainer, id: string) {
  const reservation = await fulfilmentService(scope).retrieveFloristReservation(id)
  if (reservation.state !== "booked" || reservation.operation !== "ready") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Mark the order ready before recording this step.")
  }
  if (!reservation.order_id || !await loadPaidBooking(scope, reservation.order_id)) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Capture the native payment before proceeding with fulfillment.")
  }
  return reservation
}

/** Records who took a ready delivery. Can be corrected until the delivery is recorded. */
export async function recordHandoff(scope: MedusaContainer, input: { id: string; actor: string; handoff: z.infer<typeof handoffInput> }) {
  const reservation = await readyBooking(scope, input.id)
  if ((reservation.quote as Quote)?.method !== "delivery") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Courier handoff applies to deliveries only.")
  }
  const handoff: Handoff = { ...input.handoff, handed_over_at: new Date().toISOString(), handed_over_by: input.actor }
  const updated = await fulfilmentService(scope).updateFloristReservations({
    id: reservation.id, handoff, updated_by: input.actor,
  })
  await recordAudit(scope, {
    actor_id: input.actor, action: "booking.handed_off", entity: "florist_reservation", entity_id: reservation.id,
    before: { handoff: reservation.handoff ?? null }, after: { handoff },
  })
  return updated
}

/** Records proof of delivery or collection and marks the booking fulfilled. */
export async function recordDelivery(scope: MedusaContainer, input: { id: string; actor: string; proof: z.infer<typeof deliveryInput> }) {
  const reservation = await readyBooking(scope, input.id)
  const delivery_proof: DeliveryProof = { ...input.proof, delivered_at: new Date().toISOString(), recorded_by: input.actor }
  const updated = await fulfilmentService(scope).updateFloristReservations({
    id: reservation.id, delivery_proof, operation: "fulfilled", updated_by: input.actor,
  })
  await recordAudit(scope, {
    actor_id: input.actor, action: "booking.delivered", entity: "florist_reservation", entity_id: reservation.id,
    before: { operation: "ready" }, after: { operation: "fulfilled", delivery_proof },
  })
  return updated
}
