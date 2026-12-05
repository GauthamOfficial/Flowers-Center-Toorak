import { floristProfileInput } from "../profile-input"

const profile = {
  flower_types: ["  Roses  "],
  occasions: ["Birthday"],
  colours: [],
  curated_groups: ["Seasonal", "Best sellers"],
  care_instructions: "Refresh the water.",
  seasonal_substitution_notes: null,
  lead_time_hours: 24,
  gift_variant_ids: ["variant_01ABCD"],
}

describe("florist profile input", () => {
  it("normalises catalogue labels and supports multiple merchandising groups", () => {
    expect(floristProfileInput.parse(profile)).toMatchObject({
      flower_types: ["Roses"],
      curated_groups: ["Seasonal", "Best sellers"],
    })
  })

  it.each([
    { flower_types: ["Roses", " roses "] },
    { lead_time_hours: -1 },
    { gift_variant_ids: ["prod_01ABCD"] },
    { gift_variant_ids: ["variant_01ABCD", "variant_01ABCD"] },
    { price: 0 },
  ])("rejects invalid or native commerce fields: %o", (input) => {
    expect(floristProfileInput.safeParse({ ...profile, ...input }).success).toBe(false)
  })
})
