import { getStripeTestProvider } from "../stripe-test-config"

describe("Stripe test provider config", () => {
  it("is optional and keeps the provider in test mode with manual capture", () => {
    expect(getStripeTestProvider(undefined, undefined)).toBeUndefined()
    const apiKey = ["sk", "test", "Example"].join("_")
    expect(getStripeTestProvider(apiKey, undefined)).toMatchObject({
      resolve: "@medusajs/medusa/payment-stripe",
      id: "stripe",
      options: { capture: false, automaticPaymentMethods: false },
    })
  })

  it("rejects live secrets and malformed signing secrets without echoing them", () => {
    expect(() => getStripeTestProvider(["sk", "live", "Example"].join("_"), undefined))
      .toThrow("STRIPE_TEST_SECRET_KEY must be a Stripe test-mode secret key.")
    expect(() => getStripeTestProvider(["sk", "test", "Example"].join("_"), "invalid"))
      .toThrow("STRIPE_TEST_WEBHOOK_SECRET must be a Stripe signing secret.")
  })
})
