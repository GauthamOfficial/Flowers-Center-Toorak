import { createHash } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { ILockingModule } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { contentService } from "../../../../../modules/florist-content/documents"
import { newsletterConfig, verifyNewsletterToken } from "../../../../../modules/florist-content/newsletter-token"

const changeInput = z.strictObject({ token: z.string().min(1).max(144) })

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  const action = req.params.action
  const config = newsletterConfig()
  const key = action === "unsubscribe" ? process.env.FLORIST_NEWSLETTER_KEY : config?.key
  const parsed = changeInput.safeParse(req.body)
  const id = key && key.length >= 32 && parsed.success && (action === "confirm" || action === "unsubscribe")
    ? verifyNewsletterToken(key, action, parsed.data.token) : null
  if (!id) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "This newsletter link is invalid or expired.")
  }
  const service = contentService(req.scope)
  const [contact] = await service.listFloristSubscriptions({ id })
  if (!contact) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "This newsletter link is invalid or expired.")
  }
  const locking = req.scope.resolve<ILockingModule>(Modules.LOCKING)
  const emailKey = createHash("sha256").update(contact.email).digest("hex")
  await locking.execute(`florist-newsletter:${emailKey}`, async () => {
    const current = await service.retrieveFloristSubscription(id)
    if (action === "confirm") {
      if (current.terms_version !== config?.version || ["unsubscribed", "superseded"].includes(current.status)) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "Request a new confirmation email.")
      }
      if (current.status === "pending") {
        await service.updateFloristSubscriptions({ id, status: "confirmed", confirmed_at: new Date() })
      }
    } else if (current.status !== "unsubscribed" && current.status !== "superseded") {
      await service.updateFloristSubscriptions({ id, status: "unsubscribed", unsubscribed_at: new Date() })
    }
  })
  res.json({ updated: true })
}
