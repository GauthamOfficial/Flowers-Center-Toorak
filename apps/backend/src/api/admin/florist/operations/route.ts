import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { contentService } from "../../../../modules/florist-content/documents"
import { mailConfigured } from "../../../../modules/florist-content/notices"
import { fulfilmentService } from "../../../../modules/florist-fulfillment/checkout"
import { melbourneNow } from "../../../../modules/florist-fulfillment/rules"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const today = melbourneNow().date
  const tomorrow = new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10)
  const fulfilment = fulfilmentService(req.scope)
  const content = contentService(req.scope)

  const [days, capacityExceptions, newEnquiries, pendingReviews, queued, notices] = await Promise.all([
    Promise.all([today, tomorrow].map(async (date) => {
      const [[, booked], [, awaiting], [, preparing], [, ready]] = await Promise.all([
        fulfilment.listAndCountFloristReservations({ date, state: "booked" }, { take: 1 }),
        fulfilment.listAndCountFloristReservations({ date, state: "payment_pending" }, { take: 1 }),
        fulfilment.listAndCountFloristReservations({ date, state: "booked", operation: "preparing" }, { take: 1 }),
        fulfilment.listAndCountFloristReservations({ date, state: "booked", operation: "ready" }, { take: 1 }),
      ])
      return { date, booked, awaiting, preparing, ready }
    })),
    fulfilment.listAndCountFloristReservations(
      { $or: [{ state: "exception" }, { state: "booked", operation: "exception" }] },
      { take: 20, order: { date: "ASC", slot: "ASC" } }
    ),
    content.listAndCountFloristEnquiries({ status: "new" }, { take: 1 }),
    content.listAndCountFloristReviews({ status: "pending" }, { take: 1 }),
    content.listAndCountFloristNotices({ status: "queued" }, { take: 1 }),
    content.listAndCountFloristNotices({ status: "needs_review" }, { take: 20, order: { updated_at: "DESC" } }),
  ])

  res.setHeader("Cache-Control", "no-store")
  res.json({
    days,
    exceptions: {
      count: capacityExceptions[1],
      items: capacityExceptions[0].map(({ id, order_id, date, slot, state }) => ({ id, order_id, date, slot, state })),
    },
    enquiries: newEnquiries[1],
    reviews: pendingReviews[1],
    email: {
      enabled: mailConfigured(),
      queued: queued[1],
      needs_review: notices[1],
      items: notices[0].map(({ id, kind, reference, attempts, error_category }) =>
        ({ id, kind, reference, attempts, error_category })
      ),
    },
  })
}
