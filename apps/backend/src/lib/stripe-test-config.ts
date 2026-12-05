import { MedusaError } from "@medusajs/framework/utils"

export const STRIPE_TEST_PROVIDER_ID = "pp_stripe_stripe"
export const SYSTEM_PAYMENT_PROVIDER_ID = "pp_system_default"

export function getStripeTestProvider(
  apiKey: string | undefined,
  webhookSecret: string | undefined
) {
  if (!apiKey) {
    return undefined
  }
  if (!/^sk_test_[A-Za-z0-9]+$/.test(apiKey)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "STRIPE_TEST_SECRET_KEY must be a Stripe test-mode secret key.")
  }
  if (webhookSecret && !/^whsec_[A-Za-z0-9]+$/.test(webhookSecret)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "STRIPE_TEST_WEBHOOK_SECRET must be a Stripe signing secret.")
  }

  return {
    resolve: "@medusajs/medusa/payment-stripe",
    id: "stripe",
    options: {
      apiKey,
      webhookSecret,
      capture: false,
      automaticPaymentMethods: false,
    },
  }
}
