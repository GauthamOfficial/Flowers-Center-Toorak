import { auditChanges } from "../changes"

describe("auditChanges", () => {
  it("records only fields whose values changed", () => {
    expect(auditChanges(
      { fee_cents: 1500, name: "Inner east", postcodes: ["3142"], updated_at: new Date(1) },
      { fee_cents: 1800, name: "Inner east", postcodes: ["3142", "3141"], updated_at: new Date(2) }
    )).toEqual({
      fee_cents: { before: 1500, after: 1800 },
      postcodes: { before: ["3142"], after: ["3142", "3141"] },
    })
  })

  it("treats a created record as a change from nothing", () => {
    expect(auditChanges(null, { capacity: 4 })).toEqual({ capacity: { before: null, after: 4 } })
  })

  it("returns null when nothing changed", () => {
    expect(auditChanges({ closed: true }, { closed: true, updated_by: "user_2" })).toBeNull()
  })
})
