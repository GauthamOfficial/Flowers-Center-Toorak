import { createHmac, timingSafeEqual } from "node:crypto"
import type {
  CalculateShippingOptionPriceContext,
  ValidateFulfillmentDataContext,
} from "@medusajs/framework/types"
import { AbstractFulfillmentProviderService, MathBN, MedusaError } from "@medusajs/framework/utils"

function sign(cartId: string, locationId: string, fee: number) {
  const key = process.env.FLORIST_CHECKOUT_SECRET
  if (!key || key.length < 32) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Florist shipping rates are unavailable.")
  }
  return createHmac("sha256", key)
    .update(JSON.stringify(["florist-shipping-rate", cartId, locationId, fee])).digest("hex")
}

export function floristRateData(cartId: string, locationId: string, fee: number) {
  return { fee_cents: fee, rate_signature: sign(cartId, locationId, fee) }
}

export default class FloristRateService extends AbstractFulfillmentProviderService {
  static identifier = "florist"

  async getFulfillmentOptions() {
    return [{ id: "florist-rate" }]
  }

  async canCalculate() {
    return true
  }

  async validateOption() {
    return true
  }

  private validatedRate(data: Record<string, unknown> | undefined, context: {
    id?: unknown
    currency_code?: unknown
    from_location?: { id?: string }
  }) {
    const fee = data?.fee_cents
    const signature = data?.rate_signature
    const location = context.from_location?.id
    if (context.currency_code !== "aud" || typeof context.id !== "string" || !location ||
        typeof fee !== "number" || !Number.isSafeInteger(fee) || fee < 0 || fee > 2_000_000 ||
        typeof signature !== "string" || !/^[0-9a-f]{64}$/.test(signature) ||
        !timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(sign(context.id, location, fee), "hex"))) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Check florist availability before setting the shipping rate.")
    }
    return { fee_cents: fee, rate_signature: signature }
  }

  async calculatePrice(
    _option: Record<string, unknown>, data: Record<string, unknown>, context: CalculateShippingOptionPriceContext
  ) {
    const { fee_cents } = this.validatedRate(data, context)
    return { calculated_amount: MathBN.div(fee_cents, 100).toNumber(), is_calculated_price_tax_inclusive: false }
  }

  async validateFulfillmentData(
    _option: Record<string, unknown>, data: Record<string, unknown>, context: ValidateFulfillmentDataContext
  ) {
    return this.validatedRate(data, context)
  }

  async createFulfillment() {
    return { data: {}, labels: [] }
  }

  async cancelFulfillment() {
    return {}
  }
}
