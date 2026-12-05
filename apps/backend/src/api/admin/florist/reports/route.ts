import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  capacityUtilisation, datesBetween, melbourneRange, paymentTotals, summarizeSales, toCsv, toMelbourneDate,
  type ReportOrder,
} from "../../../../lib/florist-reports"
import { fulfilmentService } from "../../../../modules/florist-fulfillment/checkout"
import { BUSINESS_ZONE, melbourneNow } from "../../../../modules/florist-fulfillment/rules"

const maxDays = 92
const pageSize = 200
const maxOrders = 5000

const params = z.strictObject({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  format: z.enum(["json", "csv"]).default("json"),
  dataset: z.enum(["orders", "products", "capacity"]).default("orders"),
})

const orderFields = [
  "id", "display_id", "status", "created_at", "currency_code",
  "item_subtotal", "discount_total", "shipping_total", "tax_total", "total",
  "items.variant_id", "items.product_title", "items.variant_title", "items.variant_sku",
  "items.quantity", "items.total",
  "promotions.code",
  "payment_collections.captured_amount", "payment_collections.refunded_amount",
]

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const parsed = params.safeParse(req.query)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter valid report dates.")
  }
  const today = melbourneNow().date
  const to = parsed.data.to ?? today
  const from = parsed.data.from ?? new Date(Date.parse(to) - 29 * 86_400_000).toISOString().slice(0, 10)
  const days = datesBetween(from, to)
  if (!days.length || days.length > maxDays) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Choose a start date on or before the end date, up to ${maxDays} days.`)
  }
  const { start, end } = melbourneRange(from, to)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const orders: ReportOrder[] = []
  let truncated = false
  for (let skip = 0; ; skip += pageSize) {
    const { data } = await query.graph({
      entity: "order",
      fields: orderFields,
      filters: { created_at: { $gte: start, $lt: end }, currency_code: "aud" },
      pagination: { skip, take: pageSize, order: { created_at: "ASC" } },
    })
    for (const row of data) {
      const { promotions, ...order } = row as unknown as ReportOrder & { promotions?: ({ code?: string | null } | null)[] }
      orders.push({
        ...order,
        promotion_codes: (promotions ?? []).flatMap((promotion) => promotion?.code ? [promotion.code] : []),
      })
    }
    if (data.length < pageSize) break
    if (orders.length >= maxOrders) {
      truncated = true
      break
    }
  }

  const service = fulfilmentService(req.scope)
  const [rules, overrides, bookings] = await Promise.all([
    service.listFloristServiceRules({}, { take: 200, order: { name: "ASC" } }),
    service.listFloristDateOverrides({ date: { $gte: from, $lte: to } }, { take: 5000 }),
    service.listFloristReservations({
      date: { $gte: from, $lte: to }, state: ["payment_pending", "booked", "exception"],
    }, { take: 20_000, select: ["rule_id", "date", "state"] }),
  ])
  const capacity = capacityUtilisation(
    rules.map((rule) => ({ ...rule, weekdays: rule.weekdays.map(Number) })),
    overrides, bookings, days,
  )
  const sales = summarizeSales(orders)

  res.setHeader("Cache-Control", "no-store")
  if (parsed.data.format === "csv") {
    const name = `florist-${parsed.data.dataset}-${from}-to-${to}.csv`
    let csv: string
    if (parsed.data.dataset === "products") {
      csv = toCsv(["product", "sku", "units", "revenue_aud"],
        sales.products.map((row) => [row.label, row.sku, row.units, row.revenue]))
    } else if (parsed.data.dataset === "capacity") {
      csv = toCsv(["rule", "method", "booked", "payment_pending", "exceptions", "offered", "utilisation_percent"],
        capacity.map((row) => [row.name, row.method, row.booked, row.payment_pending, row.exceptions, row.offered, row.utilisation]))
    } else {
      // Order export omits customer and recipient contact details by design.
      csv = toCsv(
        ["order", "placed_melbourne", "status", "currency", "merchandise", "discounts", "delivery", "tax", "total", "captured", "refunded", "promotions"],
        orders.map((order) => {
          const payment = paymentTotals(order)
          return [order.display_id, toMelbourneDate(order.created_at), order.status, order.currency_code.toUpperCase(),
            order.item_subtotal, order.discount_total, order.shipping_total, order.tax_total, order.total,
            payment.captured.toFixed(2), payment.refunded.toFixed(2), (order.promotion_codes ?? []).join(" ")]
        })
      )
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", `attachment; filename="${name}"`)
    res.send(csv)
    return
  }

  res.json({
    from, to, truncated,
    basis: {
      currency: "AUD",
      timezone: BUSINESS_ZONE,
      sales_date: "Order placed date in Melbourne. Cancelled, draft and archived orders are excluded from sales.",
      net_captured: "Captured payments less refunds for orders placed in the period.",
      capacity_date: "Delivery or pickup date. Utilisation is confirmed bookings over offered capacity.",
    },
    sales,
    capacity,
  })
}
