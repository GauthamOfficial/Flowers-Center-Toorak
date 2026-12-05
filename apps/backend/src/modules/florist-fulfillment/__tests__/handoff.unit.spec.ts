import { deliveryInput, handoffInput } from "../handoff"

describe("courier handoff and delivery input", () => {
  const original = { ...process.env }
  afterEach(() => { process.env = { ...original } })

  it("needs a courier and only HTTPS tracking links", () => {
    expect(handoffInput.safeParse({ courier: "In-house driver" }).success).toBe(true)
    expect(handoffInput.parse({ courier: "Demo", driver: "", tracking_url: "" })).toEqual({ courier: "Demo" })
    expect(handoffInput.safeParse({ courier: " " }).success).toBe(false)
    expect(handoffInput.safeParse({ courier: "Demo", tracking_url: "http://track.example.test/1" }).success).toBe(false)
    expect(handoffInput.safeParse({ courier: "Demo", tracking_url: "javascript:alert(1)" }).success).toBe(false)
    expect(handoffInput.safeParse({ courier: "Demo", extra: "x" }).success).toBe(false)
  })

  it("needs who received the order or where it was left, and an approved photo", () => {
    process.env.FLORIST_MEDIA_HOST = "media.example.test"
    expect(deliveryInput.safeParse({ received_by: "Alex" }).success).toBe(true)
    expect(deliveryInput.safeParse({ left_at: "Front porch" }).success).toBe(true)
    expect(deliveryInput.safeParse({ notes: "Nobody home" }).success).toBe(false)
    expect(deliveryInput.safeParse({ received_by: "Alex", photo_url: "https://media.example.test/p.webp" }).success).toBe(true)
    expect(deliveryInput.safeParse({ received_by: "Alex", photo_url: "https://evil.test/p.webp" }).success).toBe(false)
  })
})
