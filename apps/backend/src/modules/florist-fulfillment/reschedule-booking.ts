import type { ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { recordAudit } from "../florist-audit/record"
import { queueNotice } from "../florist-content/notices"
import { fulfilmentService } from "./checkout"
import { quoteAvailability, type DeliveryRequest, type ServiceRule } from "./rules"

export type RescheduleInput = {
  reservationId: string
  actorId: string
  date: string
  slot: string
  reason: string
}

export type ScheduleChange = {
  from: { date: string; slot: string }
  to: { date: string; slot: string }
  actor: string
  at: string
  reason: string
  fee_cents: number
}

// A request that matches only the booked rule, so the quote is evaluated against
// the same zone or pickup location the customer originally paid for.
export function bookedRuleRequest(rule: ServiceRule, date: string): DeliveryRequest {
  return rule.method === "pickup"
    ? { method: "pickup", location_id: rule.location_id, date }
    : { method: "delivery", location_id: rule.location_id, postcode: rule.postcodes[0], suburb: rule.suburbs[0], date }
}

/**
 * Moves a paid booking to another date or time within the same service rule.
 * Staff must record the customer's agreement as the reason. Capacity is checked
 * with the same rules as checkout, under the same capacity lock. The paid fee is
 * not changed: any extra charge must go through a native order edit.
 */
export async function rescheduleBooking(scope: MedusaContainer, input: RescheduleInput) {
  const service = fulfilmentService(scope)
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  const initial = await service.retrieveFloristReservation(input.reservationId)

  return locking.execute(`florist-reservation:${initial.cart_id}`, async () => {
    const booking = await service.retrieveFloristReservation(initial.id)
    if (booking.state !== "booked" || !booking.order_id ||
        booking.operation === "ready" || booking.operation === "fulfilled") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED,
        "Only confirmed bookings that are not yet ready or fulfilled can be rescheduled.")
    }
    if (booking.date === input.date && booking.slot === input.slot) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose a different date or time.")
    }
    const stored = await service.retrieveFloristServiceRule(booking.rule_id)
    const rule: ServiceRule = { ...stored, weekdays: stored.weekdays.map(Number) }
    if (!rule.enabled) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "The booked service rule is disabled. Enable it before rescheduling.")
    }

    return locking.execute(`florist-capacity:${rule.id}:${input.date}`, async () => {
      const now = new Date()
      const [overrides, rows] = await Promise.all([
        service.listFloristDateOverrides({ rule_id: rule.id, date: input.date }),
        service.listFloristReservations({
          rule_id: rule.id, date: input.date,
          state: ["held", "payment_pending", "booked", "exception"],
        }),
      ])
      const others = rows.filter((row) => row.id !== booking.id &&
        (row.state !== "held" || new Date(row.expires_at) > now))
      const quote = quoteAvailability({
        rules: [rule],
        request: bookedRuleRequest(rule, input.date),
        overrides: overrides.map((entry) => ({ ...entry, slots: entry.slots as string[] | null })),
        allocations: others,
        now,
      })
      if (!quote.available) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, quote.reason)
      }
      if (!quote.slots.includes(input.slot)) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "CAPACITY_FULL")
      }
      const used = new Set(others.map((row) => row.position))
      const position = Array.from({ length: quote.capacity }, (_, index) => index).find((index) => !used.has(index))
      if (position === undefined) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "CAPACITY_FULL")
      }

      const change: ScheduleChange = {
        from: { date: booking.date, slot: booking.slot },
        to: { date: input.date, slot: input.slot },
        actor: input.actorId,
        at: now.toISOString(),
        reason: input.reason,
        fee_cents: quote.fee_cents,
      }
      const history = [...((booking.schedule_history as ScheduleChange[] | null) ?? []), change]
      const updated = await service.updateFloristReservations({
        id: booking.id, date: input.date, slot: input.slot, position,
        schedule_history: history as unknown as Record<string, unknown>,
        updated_by: input.actorId,
      })
      await recordAudit(scope, {
        actor_id: input.actorId, action: "booking.rescheduled", entity: "florist_reservation",
        entity_id: booking.id, reason: input.reason,
        before: change.from, after: change.to,
      })
      await queueNotice(scope, "booking_rescheduled", booking.order_id!, String(history.length))
      return { reservation: updated, fee_cents: quote.fee_cents, paid_fee_cents: booking.quote?.fee_cents ?? null }
    })
  })
}
