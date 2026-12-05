import { createHash } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { ILockingModule } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { contentService } from "../../../../modules/florist-content/documents"
import { newsletterConfig } from "../../../../modules/florist-content/newsletter-token"

const requestInput = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(254),
  consent: z.literal(true),
  website: z.string().max(200),
})

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  const config = newsletterConfig()
  if (!config) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Newsletter sign-up is unavailable.")
  }
  const parsed = requestInput.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter your email and confirm your consent.")
  }
  const { email, website } = parsed.data
  if (!website) {
    const locking = req.scope.resolve<ILockingModule>(Modules.LOCKING)
    const emailKey = createHash("sha256").update(email).digest("hex")
    await locking.execute(`florist-newsletter:${emailKey}`, () =>
      contentService(req.scope).acceptNewsletter(email, config.version)
    )
  }
  res.status(202).json({ accepted: true })
}
