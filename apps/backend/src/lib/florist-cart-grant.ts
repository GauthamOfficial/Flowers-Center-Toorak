import { createHmac, timingSafeEqual } from "node:crypto"
import { MedusaError } from "@medusajs/framework/utils"

export function checkoutChannel() {
  return process.env.FLORIST_CHECKOUT_SALES_CHANNEL_ID
}

export function assertCartGrant(cartId: string, grant: string | undefined) {
  const secret = process.env.FLORIST_CHECKOUT_SECRET
  const [expiry, signature] = (grant ?? "").split(".")
  const expiresAt = Number(expiry)
  const now = Math.floor(Date.now() / 1000)
  if (!secret || secret.length < 32 || !Number.isSafeInteger(expiresAt) ||
    expiresAt <= now || expiresAt > now + 604800 || !/^[a-f0-9]{64}$/.test(signature ?? "")) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "The checkout session is missing or expired.")
  }
  const expected = createHmac("sha256", secret).update(`${cartId}.${expiry}`).digest()
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "The checkout session is missing or expired.")
  }
}
