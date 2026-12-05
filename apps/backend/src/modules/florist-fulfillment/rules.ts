import { z } from "@medusajs/framework/zod"

export const BUSINESS_ZONE = "Australia/Melbourne"
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
const day = z.iso.date()

export const deliveryRuleInput = z.strictObject({
  name: z.string().trim().min(1).max(120),
  method: z.enum(["delivery", "pickup"]),
  location_id: z.string().trim().min(1).max(80),
  shipping_option_id: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  postcodes: z.array(z.string().regex(/^\d{4}$/)).max(200),
  suburbs: z.array(z.string().trim().min(1).max(80)).max(200),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  slots: z.array(time).min(1).max(48),
  cutoff: time,
  horizon_days: z.number().int().min(0).max(90),
  lead_minutes: z.number().int().min(0).max(43200),
  capacity: z.number().int().min(1).max(1000),
  slot_capacity: z.number().int().min(1).max(1000),
  priority: z.number().int().min(0).max(100),
  fee_cents: z.number().int().min(0).max(1000000),
  minimum_cents: z.number().int().min(0).max(1000000),
  free_from_cents: z.number().int().min(0).max(1000000).nullable(),
}).superRefine((rule, ctx) => {
  if (rule.method === "delivery" && !rule.postcodes.length) {
    ctx.addIssue({ code: "custom", path: ["postcodes"], message: "Add a delivery postcode." })
  }
  if (rule.slot_capacity > rule.capacity) {
    ctx.addIssue({ code: "custom", path: ["slot_capacity"], message: "Slot capacity exceeds daily capacity." })
  }
  if (new Set(rule.slots).size !== rule.slots.length) {
    ctx.addIssue({ code: "custom", path: ["slots"], message: "Enter each time once." })
  }
})

export const deliveryRequest = z.strictObject({
  method: z.enum(["delivery", "pickup"]),
  postcode: z.string().regex(/^\d{4}$/).optional(),
  suburb: z.string().trim().max(80).optional(),
  location_id: z.string().min(1).max(80).optional(),
  date: day,
})
export const overrideInput = z.strictObject({
  rule_id: z.string().min(1).max(80),
  date: day,
  closed: z.boolean(),
  slots: z.array(time).min(1).max(48).nullable(),
  cutoff: time.nullable(),
  capacity: z.number().int().min(1).max(1000).nullable(),
  surcharge_cents: z.number().int().min(0).max(1000000),
}).refine((value) => !value.slots || new Set(value.slots).size === value.slots.length, "Enter each time once.")

export type RuleInput = z.infer<typeof deliveryRuleInput>
export type ServiceRule = RuleInput & { id: string; updated_at: Date | string }
export type DeliveryRequest = z.infer<typeof deliveryRequest>
export type DateOverride = z.infer<typeof overrideInput>
export type Allocation = { slot: string }
export type QuoteError = "ZONE_UNSUPPORTED" | "ZONE_AMBIGUOUS" | "DATE_UNAVAILABLE" | "CUTOFF_PASSED" | "MINIMUM_ORDER" | "CAPACITY_FULL"

const localClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BUSINESS_ZONE,
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
})
const dayMs = 86_400_000
const minuteMs = 60_000

export function melbourneNow(now = new Date()) {
  const [date, time] = localClock.format(now).split(" ")
  return { date, time }
}

export const localInstant = (date: string, time: string) => {
  const naive = Date.parse(`${date}T${time}:00Z`)
  const candidates = [10, 11].map((hour) => new Date(naive - hour * 60 * minuteMs))
    .filter((instant) => localClock.format(instant) === `${date} ${time}`)
  return candidates.length === 1 ? candidates[0] : null
}

export const normalizeSuburb = (value?: string) =>
  (value ?? "").trim().toLocaleLowerCase("en-AU").replace(/\s+/g, " ")

export function ruleCandidates(rules: ServiceRule[], request: DeliveryRequest) {
  return rules.flatMap((rule) => {
    if (!rule.enabled || rule.method !== request.method) {
      return []
    }
    if (request.method === "pickup") {
      return request.location_id === rule.location_id ? [{ rule, weight: rule.priority }] : []
    }
    if (request.location_id && request.location_id !== rule.location_id) {
      return []
    }
    if (!request.postcode || !rule.postcodes.includes(request.postcode)) {
      return []
    }
    const specificity = rule.suburbs.length ? 101 : 0
    return !specificity || rule.suburbs.some((suburb) => normalizeSuburb(suburb) === normalizeSuburb(request.suburb))
      ? [{ rule, weight: specificity + rule.priority }]
      : []
  }).sort((a, b) => b.weight - a.weight)
}

export function quoteAvailability({
  rules, request, overrides, allocations, now, subtotalCents,
  productLeadMinutes = 0,
}: {
  rules: ServiceRule[]
  request: DeliveryRequest
  overrides: DateOverride[]
  allocations: Allocation[]
  now: Date
  subtotalCents?: number
  productLeadMinutes?: number
}) {
  const [best, next] = ruleCandidates(rules, request)
  const reject = (reason: QuoteError) => ({ available: false as const, reason })
  if (!best) {
    return reject("ZONE_UNSUPPORTED")
  }
  if (best.weight === next?.weight) {
    return reject("ZONE_AMBIGUOUS")
  }

  const { rule } = best
  const local = melbourneNow(now)
  const daysAhead = (Date.parse(request.date) - Date.parse(local.date)) / dayMs
  const weekday = new Date(request.date).getUTCDay()
  const override = overrides.find((entry) => entry.rule_id === rule.id && entry.date === request.date)
  if (daysAhead < 0 || daysAhead > rule.horizon_days || override?.closed ||
      (!rule.weekdays.includes(weekday) && !override?.slots)) {
    return reject("DATE_UNAVAILABLE")
  }
  if (daysAhead === 0 && local.time >= (override?.cutoff ?? rule.cutoff)) {
    return reject("CUTOFF_PASSED")
  }
  if (subtotalCents !== undefined && subtotalCents < rule.minimum_cents) {
    return reject("MINIMUM_ORDER")
  }

  const leadTime = Math.max(rule.lead_minutes, productLeadMinutes)
  const slots = [...(override?.slots ?? rule.slots)].sort().filter((slot) => {
    const instant = localInstant(request.date, slot)
    return instant && instant.getTime() >= now.getTime() + leadTime * minuteMs
  })
  if (!slots.length) {
    return reject("DATE_UNAVAILABLE")
  }

  const capacity = override?.capacity ?? rule.capacity
  const availableSlots = slots.filter(
    (slot) => allocations.filter((allocation) => allocation.slot === slot).length < rule.slot_capacity
  )
  if (allocations.length >= capacity || !availableSlots.length) {
    return reject("CAPACITY_FULL")
  }

  const free = subtotalCents !== undefined && rule.free_from_cents !== null && subtotalCents >= rule.free_from_cents
  return {
    available: true as const,
    rule_id: rule.id,
    name: rule.name,
    location_id: rule.location_id,
    shipping_option_id: rule.shipping_option_id,
    method: rule.method,
    date: request.date,
    slots: availableSlots,
    timezone: BUSINESS_ZONE,
    capacity,
    currency_code: "aud" as const,
    fee_cents: (free ? 0 : rule.fee_cents) + (override?.surcharge_cents ?? 0),
    version: new Date(rule.updated_at).toISOString(),
  }
}
