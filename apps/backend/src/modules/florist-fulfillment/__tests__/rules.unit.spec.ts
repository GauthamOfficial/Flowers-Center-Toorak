import { melbourneNow, quoteAvailability, type ServiceRule } from "../rules"

const rule: ServiceRule = {
  id: "test", updated_at: "2026-09-01T00:00:00Z",
  name: "Melbourne", method: "delivery", location_id: "test-location",
  shipping_option_id: "test-option", enabled: true, postcodes: ["3142"], suburbs: [],
  weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["10:00", "17:00"], cutoff: "16:00",
  horizon_days: 7, lead_minutes: 0, capacity: 3, slot_capacity: 2, priority: 0,
  fee_cents: 1250, minimum_cents: 3000, free_from_cents: 10000,
}
const options = {
  rules: [rule],
  request: { method: "delivery" as const, postcode: "3142", date: "2026-10-05" },
  overrides: [],
  allocations: [],
  now: new Date("2026-10-05T04:58:00Z"),
}

describe("Melbourne availability", () => {
  it("uses a strict DST-adjusted cutoff and drops slots already passed", () => {
    expect(melbourneNow(options.now)).toEqual({ date: "2026-10-05", time: "15:58" })
    expect(quoteAvailability(options)).toMatchObject({ available: true, slots: ["17:00"] })
    expect(quoteAvailability({ ...options, now: new Date("2026-10-05T05:00:00Z") }))
      .toEqual({ available: false, reason: "CUTOFF_PASSED" })
  })
  it("excludes Melbourne times skipped at the DST transition", () => {
    const result = quoteAvailability({
      ...options, now: new Date("2026-10-03T03:00:00Z"),
      request: { ...options.request, date: "2026-10-04" },
      rules: [{ ...rule, slots: ["02:30", "10:00"] }],
    })
    expect(result).toMatchObject({ available: true, slots: ["10:00"] })
  })
  it("rejects tied zones, protects daily capacity, and honors the free-shipping threshold", () => {
    expect(quoteAvailability({ ...options, rules: [rule, { ...rule, id: "tie" }] }))
      .toMatchObject({ available: false, reason: "ZONE_AMBIGUOUS" })
    expect(quoteAvailability({ ...options, allocations: [{ slot: "17:00" }, { slot: "17:00" }] }))
      .toMatchObject({ available: false, reason: "CAPACITY_FULL" })
    expect(quoteAvailability({ ...options, subtotalCents: 10000 })).toMatchObject({ fee_cents: 0 })
    expect(quoteAvailability({ ...options, subtotalCents: 2999 }))
      .toMatchObject({ available: false, reason: "MINIMUM_ORDER" })
  })
  it("lets exact suburbs take precedence and treats a hard closure as unavailable", () => {
    const specific = { ...rule, id: "specific", suburbs: ["Toorak"] }
    const request = { ...options.request, suburb: " TOORAK " }
    expect(quoteAvailability({ ...options, request, rules: [{ ...rule, priority: 100 }, specific] }))
      .toMatchObject({ rule_id: "specific" })
    expect(quoteAvailability({ ...options, request, rules: [rule, specific], overrides: [{
      rule_id: "specific", date: request.date, closed: true, slots: ["17:00"],
      cutoff: null, capacity: null, surcharge_cents: 0,
    }] })).toEqual({ available: false, reason: "DATE_UNAVAILABLE" })
  })
})
