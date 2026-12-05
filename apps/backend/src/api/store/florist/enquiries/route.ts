import { createHash } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { ILockingModule } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { contentService, publishedDocument } from "../../../../modules/florist-content/documents"
import { contentHandle } from "../../../../modules/florist-content/schema"

const enquiry = z.strictObject({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().max(40).nullable(),
  service_handle: contentHandle,
  event_date: z.iso.date().nullable(),
  message: z.string().trim().min(10).max(3500),
  consent: z.literal(true),
  website: z.string().max(200),
})

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  const parsed = enquiry.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Check the enquiry details and consent.")
  }
  const { website, consent: _consent, ...details } = parsed.data
  if (website) {
    res.status(202).json({ accepted: true })
    return
  }
  const page = await publishedDocument(req.scope, details.service_handle)
  if (page?.document.kind !== "service") {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Service enquiries are unavailable for this page.")
  }

  const service = contentService(req.scope)
  const locking = req.scope.resolve<ILockingModule>(Modules.LOCKING)
  const key = createHash("sha256").update(details.email).digest("hex")
  const accepted = await locking.execute(`florist-enquiry:${key}`, async () => {
    const latest = await service.listFloristEnquiries({
      email: details.email,
      created_at: { $gte: new Date(Date.now() - 60 * 60_000) },
    }, { take: 3 })
    if (latest.length >= 3) {
      return false
    }
    await service.acceptEnquiry(details)
    return true
  })
  if (!accepted) {
    res.status(429).json({ message: "Please wait before submitting another enquiry." })
    return
  }
  res.status(202).json({ accepted: true })
}
