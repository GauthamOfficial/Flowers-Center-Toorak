import type { BigNumberInput } from "@medusajs/framework/types"
import { MathBN, MedusaError } from "@medusajs/framework/utils"
import { BUSINESS_ZONE, localInstant } from "../modules/florist-fulfillment/rules"

const dayMs = 86_400_000

// Spreadsheet applications execute cells starting with these characters as formulas.
const formulaStart = /^[=+\-@\t\r]/

/** Quotes a CSV cell and neutralises spreadsheet formula injection. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ""
  let text = value instanceof Date ? value.toISOString() : String(value)
  if (formulaStart.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) {
    text = `'${text}`
  }
  return /[",\n\r]/.test(text) || text.startsWith("'") ? `"${text.replaceAll("\"", "\"\"")}"` : text
}

export function toCsv(headers: string[], rows: unknown[][]) {
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n"
}

/** UTC instants bounding a Melbourne calendar date range, end exclusive. */
export function melbourneRange(from: string, to: string) {
  const next = new Date(Date.parse(to) + dayMs).toISOString().slice(0, 10)
  const start = localInstant(from, "00:00")
  const end = localInstant(next, "00:00")
  if (!start || !end) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Melbourne midnight is always a valid local time.")
  }
  return { start, end }
}

export function datesBetween(from: string, to: string) {
  const days: string[] = []
  for (let time = Date.parse(from); time <= Date.parse(to); time += dayMs) {
    days.push(new Date(time).toISOString().slice(0, 10))
  }
  return days
}

const melbourneDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BUSINESS_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
})
export const toMelbourneDate = (value: Date | string) => melbourneDate.format(new Date(value))

export type ReportItem = {
  variant_id?: string | null
  product_title?: string | null
  variant_title?: string | null
  variant_sku?: string | null
  quantity: BigNumberInput
  total?: BigNumberInput | null
}

export type ReportOrder = {
  id: string
  display_id?: number | null
  status: string
  created_at: Date | string
  currency_code: string
  item_subtotal?: BigNumberInput | null
  discount_total?: BigNumberInput | null
  shipping_total?: BigNumberInput | null
  tax_total?: BigNumberInput | null
  total?: BigNumberInput | null
  items?: (ReportItem | null)[] | null
  promotion_codes?: string[]
  payment_collections?: ({
    captured_amount?: BigNumberInput | null
    refunded_amount?: BigNumberInput | null
  } | null)[] | null
}

const amount = (value: BigNumberInput | null | undefined) => MathBN.convert(value ?? 0)
const text = (value: BigNumberInput) => MathBN.convert(value).toFixed(2)

export const excludedStatuses = new Set(["canceled", "draft", "archived"])

export function paymentTotals(order: ReportOrder) {
  const collections = (order.payment_collections ?? []).filter((entry) => entry != null)
  return {
    captured: MathBN.sum(0, ...collections.map((entry) => amount(entry.captured_amount))),
    refunded: MathBN.sum(0, ...collections.map((entry) => amount(entry.refunded_amount))),
  }
}

/**
 * Sales summary for orders placed in the period. Cancelled, draft and archived
 * orders are excluded from sales figures; refunds are counted for every order so
 * refunds on later-cancelled orders still appear.
 */
export function summarizeSales(orders: ReportOrder[]) {
  const counted = orders.filter((order) => !excludedStatuses.has(order.status))
  const sum = (pick: (order: ReportOrder) => BigNumberInput | null | undefined, list = counted) =>
    MathBN.sum(0, ...list.map((order) => amount(pick(order))))
  const payments = orders.map(paymentTotals)
  const captured = MathBN.sum(0, ...payments.map((entry) => entry.captured))
  const refunded = MathBN.sum(0, ...payments.map((entry) => entry.refunded))
  const paidOrders = counted.filter((order) => MathBN.gt(paymentTotals(order).captured, 0))
  const net = MathBN.sub(captured, refunded)

  const products = new Map<string, { label: string; sku: string; units: BigNumberInput; revenue: BigNumberInput }>()
  for (const order of counted) {
    for (const item of order.items ?? []) {
      if (!item) continue
      const key = item.variant_id ?? `${item.product_title}/${item.variant_title}`
      const current = products.get(key) ?? {
        label: [item.product_title, item.variant_title].filter(Boolean).join(" · "),
        sku: item.variant_sku ?? "", units: 0, revenue: 0,
      }
      current.units = MathBN.add(current.units, item.quantity)
      current.revenue = MathBN.add(current.revenue, amount(item.total))
      products.set(key, current)
    }
  }

  const promotions = new Map<string, number>()
  for (const order of counted) {
    for (const code of new Set(order.promotion_codes ?? [])) {
      promotions.set(code, (promotions.get(code) ?? 0) + 1)
    }
  }

  return {
    orders: counted.length,
    excluded_orders: orders.length - counted.length,
    paid_orders: paidOrders.length,
    merchandise: text(sum((order) => order.item_subtotal)),
    discounts: text(sum((order) => order.discount_total)),
    delivery: text(sum((order) => order.shipping_total)),
    tax: text(sum((order) => order.tax_total)),
    order_total: text(sum((order) => order.total)),
    captured: text(captured),
    refunded: text(refunded),
    refunded_orders: payments.filter((entry) => MathBN.gt(entry.refunded, 0)).length,
    net_captured: text(net),
    average_order_value: paidOrders.length ? text(MathBN.div(sum((order) => order.total, paidOrders), paidOrders.length)) : "0.00",
    products: [...products.values()]
      .map((entry) => ({ ...entry, units: Number(MathBN.convert(entry.units)), revenue: text(entry.revenue) }))
      .sort((a, b) => b.units - a.units || a.label.localeCompare(b.label)),
    promotions: [...promotions].map(([code, orders]) => ({ code, orders }))
      .sort((a, b) => b.orders - a.orders || a.code.localeCompare(b.code)),
  }
}

export type CapacityRule = {
  id: string
  name: string
  method: string
  weekdays: number[]
  capacity: number
}
export type CapacityOverride = { rule_id: string; date: string; closed: boolean; capacity: number | null; slots: unknown }
export type CapacityBooking = { rule_id: string; date: string; state: string }

/** Booked versus offered capacity per service rule, using the booking date. */
export function capacityUtilisation(
  rules: CapacityRule[], overrides: CapacityOverride[], bookings: CapacityBooking[], days: string[]
) {
  return rules.map((rule) => {
    let offered = 0
    for (const date of days) {
      const override = overrides.find((entry) => entry.rule_id === rule.id && entry.date === date)
      const open = override ? !override.closed && (rule.weekdays.includes(new Date(date).getUTCDay()) || Boolean(override.slots)) :
        rule.weekdays.includes(new Date(date).getUTCDay())
      if (open) offered += override?.capacity ?? rule.capacity
    }
    const mine = bookings.filter((entry) => entry.rule_id === rule.id)
    const booked = mine.filter((entry) => entry.state === "booked").length
    return {
      rule_id: rule.id,
      name: rule.name,
      method: rule.method,
      booked,
      payment_pending: mine.filter((entry) => entry.state === "payment_pending").length,
      exceptions: mine.filter((entry) => entry.state === "exception").length,
      offered,
      utilisation: offered ? Math.round((booked / offered) * 1000) / 10 : null,
    }
  })
}
