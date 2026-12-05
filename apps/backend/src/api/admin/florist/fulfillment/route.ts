import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import type { ILockingModule } from "@medusajs/framework/types"
import { z } from "@medusajs/framework/zod"
import { availability, fulfilmentService } from "../../../../modules/florist-fulfillment/checkout"
import { releaseCancelledBooking } from "../../../../modules/florist-fulfillment/release-cancelled-booking"
import { rescheduleBooking } from "../../../../modules/florist-fulfillment/reschedule-booking"
import { deliveryInput, handoffInput, recordDelivery, recordHandoff } from "../../../../modules/florist-fulfillment/handoff"
import { recordAudit } from "../../../../modules/florist-audit/record"
import { loadPaidBooking } from "../../../../modules/florist-content/notices"
import { deliveryRequest, deliveryRuleInput, melbourneNow, normalizeSuburb, overrideInput } from "../../../../modules/florist-fulfillment/rules"

const actions = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("rule"), id: z.string().max(80).optional(), rule: deliveryRuleInput }),
  z.strictObject({
    action: z.literal("preview"),
    id: z.string().max(80).optional(),
    rule: deliveryRuleInput,
    request: deliveryRequest,
    subtotal_cents: z.number().int().min(0).max(10_000_000),
  }),
  z.strictObject({ action: z.literal("override"), override: overrideInput }),
  z.strictObject({
    action: z.literal("release_cancelled"),
    id: z.string().min(1).max(80),
    reason: z.string().trim().min(10).max(240),
  }),
  z.strictObject({
    action: z.literal("operation"), id: z.string().max(80),
    operation: z.enum(["preparing", "ready", "fulfilled", "exception"]),
  }),
  z.strictObject({
    action: z.literal("reschedule"),
    id: z.string().min(1).max(80),
    date: z.iso.date(),
    slot: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    reason: z.string().trim().min(10).max(240),
    customer_agreed: z.literal(true, { error: "Confirm the customer agreed to the new date." }),
  }),
  z.strictObject({ action: z.literal("handoff"), id: z.string().min(1).max(80), handoff: handoffInput }),
  z.strictObject({ action: z.literal("delivered"), id: z.string().min(1).max(80), proof: deliveryInput }),
])

const isOverlap = (first: string[], second: string[]) => first.some((value) => second.includes(value))

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const date = typeof req.query.date === "string" ? z.iso.date().safeParse(req.query.date) : null
  if (date && !date.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter a valid calendar date.")
  }
  const requestedDate = date?.data ?? melbourneNow().date
  const service = fulfilmentService(req.scope)
  const [rules, overrides, reservations] = await Promise.all([
    service.listFloristServiceRules({}, { take: 100, order: { name: "ASC" } }),
    service.listFloristDateOverrides({ date: requestedDate }, { take: 100 }),
    service.listFloristReservations({
      date: requestedDate,
      state: ["payment_pending", "booked", "exception"],
    }, { take: 100, order: { slot: "ASC" } }),
  ])
  res.setHeader("Cache-Control", "no-store")
  res.json({ date: requestedDate, rules: rules.map((rule) => ({
    ...rule, weekdays: rule.weekdays.map(Number),
  })), overrides, reservations })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const parsed = actions.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.issues[0].message)
  }
  const input = parsed.data
  if (input.action === "release_cancelled") {
    const result = await releaseCancelledBooking(req.scope, {
      reservationId: input.id, ownerId: req.auth_context.actor_id, reason: input.reason,
    })
    await recordAudit(req.scope, {
      actor_id: req.auth_context.actor_id, action: "booking.capacity_released",
      entity: "florist_reservation", entity_id: input.id, reason: input.reason,
    })
    res.setHeader("Cache-Control", "no-store")
    res.json({ result })
    return
  }
  if (input.action === "reschedule") {
    const result = await rescheduleBooking(req.scope, {
      reservationId: input.id, actorId: req.auth_context.actor_id,
      date: input.date, slot: input.slot, reason: input.reason,
    })
    res.setHeader("Cache-Control", "no-store")
    res.json({ result })
    return
  }
  if (input.action === "preview") {
    const draft = { ...input.rule, id: input.id ?? "preview", enabled: true, updated_at: new Date() }
    if (input.request.method !== draft.method) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose the same method as the draft rule.")
    }
    const result = await availability(req.scope, { ...input.request, location_id: draft.location_id }, {
      draftRule: draft, subtotalCents: input.subtotal_cents,
    })
    res.setHeader("Cache-Control", "no-store")
    res.json({ result, uses_draft: result.available && result.rule_id === draft.id })
    return
  }
  const service = fulfilmentService(req.scope)
  const actor = req.auth_context.actor_id
  const locking = req.scope.resolve<ILockingModule>(Modules.LOCKING)
  const result = await locking.execute("florist-rules-admin", async () => {
    if (input.action === "override") {
      await service.retrieveFloristServiceRule(input.override.rule_id)
      const [existing] = await service.listFloristDateOverrides({
        rule_id: input.override.rule_id, date: input.override.date,
      })
      const data = { ...input.override, updated_by: actor }
      const saved = existing
        ? await service.updateFloristDateOverrides({ id: existing.id, ...data })
        : await service.createFloristDateOverrides(data)
      await recordAudit(req.scope, {
        actor_id: actor, action: existing ? "date_override.updated" : "date_override.created",
        entity: "florist_date_override", entity_id: saved.id, before: existing ?? null, after: saved,
      })
      return saved
    }
    if (input.action === "handoff") {
      return recordHandoff(req.scope, { id: input.id, actor, handoff: input.handoff })
    }
    if (input.action === "delivered") {
      return recordDelivery(req.scope, { id: input.id, actor, proof: input.proof })
    }
    if (input.action === "operation") {
      const reservation = await service.retrieveFloristReservation(input.id)
      const allowed: Record<string, string[]> = {
        pending: ["preparing", "exception"],
        preparing: ["ready", "exception"],
        ready: ["fulfilled", "exception"],
        fulfilled: [],
        exception: ["preparing"],
      }
      if (reservation.state !== "booked" ||
          !allowed[reservation.operation ?? "pending"].includes(input.operation)) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order cannot move to that status.")
      }
      if (input.operation !== "exception" &&
          (!reservation.order_id || !await loadPaidBooking(req.scope, reservation.order_id))) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "Capture the native payment before proceeding with fulfillment.")
      }
      const updated = await service.updateFloristReservations({
        id: input.id, operation: input.operation, updated_by: actor,
      })
      await recordAudit(req.scope, {
        actor_id: actor, action: "booking.status_changed", entity: "florist_reservation", entity_id: input.id,
        before: { operation: reservation.operation ?? "pending" }, after: { operation: input.operation },
      })
      return updated
    }
    const rule = input.rule
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const [location, option] = await Promise.all([
      query.graph({ entity: "stock_location", fields: ["id"], filters: { id: rule.location_id } }),
      query.graph({ entity: "shipping_option", fields: ["id"], filters: { id: rule.shipping_option_id } }),
    ])
    if (!location.data.length || !option.data.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Select an existing stock location and shipping option.")
    }
    if (rule.enabled) {
      const candidates = await service.listFloristServiceRules({
        enabled: true, method: rule.method, priority: rule.priority,
      })
      const conflict = candidates.some((candidate) => candidate.id !== input.id && (
        rule.method === "pickup" ? candidate.location_id === rule.location_id :
        isOverlap(candidate.postcodes, rule.postcodes) && (
          (!candidate.suburbs.length && !rule.suburbs.length) ||
          isOverlap(candidate.suburbs.map(normalizeSuburb), rule.suburbs.map(normalizeSuburb))
        )
      ))
      if (conflict) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "An enabled rule overlaps at this priority.")
      }
    }
    const data = { ...rule, weekdays: rule.weekdays.map(String), updated_by: actor }
    const previous = input.id ? await service.retrieveFloristServiceRule(input.id) : null
    const saved = input.id
      ? await service.updateFloristServiceRules({ id: input.id, ...data })
      : await service.createFloristServiceRules(data)
    await recordAudit(req.scope, {
      actor_id: actor, action: previous ? "service_rule.updated" : "service_rule.created",
      entity: "florist_service_rule", entity_id: saved.id, before: previous, after: saved,
    })
    return saved
  })
  res.json({ result })
}
