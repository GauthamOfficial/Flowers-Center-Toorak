import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { giftLink } from "../florist-catalogue/gift-groups"
import { fulfilmentService } from "./checkout"
import { isPaidFloristOrder } from "./paid-order"

export const preparationFilters = z.strictObject({
  date: z.iso.date(),
  method: z.enum(["delivery", "pickup"]).optional(),
  location_id: z.string().regex(/^sloc_[a-z0-9]+$/i).max(80).optional(),
  operation: z.enum(["pending", "preparing", "ready"]).optional(),
  format: z.enum(["sheet", "labels", "csv"]).default("sheet"),
})

export async function listPreparation(scope: MedusaContainer, filters: z.infer<typeof preparationFilters>) {
  const limit = 500
  const [bookings, count] = await fulfilmentService(scope).listAndCountFloristReservations({
    date: filters.date,
    state: "booked",
    ...(filters.operation && { operation: filters.operation === "pending" ? null : filters.operation }),
  }, { take: limit, order: { slot: "ASC", id: "ASC" } })
  if (count > limit) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Too many bookings to prepare together. Choose a preparation status.")
  }
  const selected = bookings.filter((booking) =>
    booking.order_id && booking.operation !== "exception" && booking.operation !== "fulfilled" &&
    (!filters.method || booking.quote.method === filters.method) &&
    (!filters.location_id || booking.quote.location_id === filters.location_id) &&
    (filters.format !== "labels" || booking.quote.method === "delivery")
  )
  if (!selected.length) return []

  const labels = filters.format === "labels"
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id", "status", "display_id", "total", "currency_code",
      "payment_collections.currency_code", "payment_collections.captured_amount", "payment_collections.refunded_amount",
      ...(labels ? [
        "shipping_address.first_name", "shipping_address.last_name", "shipping_address.company",
        "shipping_address.address_1", "shipping_address.address_2", "shipping_address.city",
        "shipping_address.province", "shipping_address.postal_code",
      ] : ["items.title", "items.variant_title", "items.variant_sku", "items.quantity", "items.metadata"]),
    ],
    filters: { id: selected.flatMap(({ order_id }) => order_id ? [order_id] : []) },
  })
  const paid = new Map(data.filter((order) => isPaidFloristOrder(order)).map((order) => [order.id, order]))
  return selected.flatMap((booking) => {
    const order = paid.get(booking.order_id ?? "")
    if (!order) return []
    const address = order.shipping_address
    return [{
      order_number: String(order.display_id ?? order.id),
      date: booking.date,
      slot: booking.slot,
      method: String(booking.quote.method),
      operation: booking.operation ?? "pending",
      ...(filters.format === "sheet" && {
        anonymous_gift: booking.anonymous_gift,
        gift_message: booking.gift_message,
      }),
      label: labels && address ? {
        recipient: [address.first_name, address.last_name].filter(Boolean).join(" "),
        company: address.company,
        address: [address.address_1, address.address_2],
        locality: [address.city, address.province?.replace(/^au-/i, "").toUpperCase(), address.postal_code].filter(Boolean).join(" "),
      } : null,
      items: (order.items ?? []).flatMap((item) => item ? [{
        title: item.title, variant: item.variant_title, sku: item.variant_sku,
        quantity: Number(item.quantity), gift: giftLink(item)?.role === "gift",
      }] : []),
    }]
  })
}

function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? "").replace(/[\r\n]+/g, " ")
  const safe = /^[\t\r\n]|^[\s\uFEFF]*[=+@-]/u.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function preparationCsv(rows: Awaited<ReturnType<typeof listPreparation>>) {
  return [
    ["Order", "Melbourne date", "Time", "Method", "Status", "Product", "Variant", "SKU", "Quantity", "Linked gift"],
    ...rows.flatMap((row) => row.items.map((item) => [
      row.order_number, row.date, row.slot, row.method, row.operation, item.title,
      item.variant, item.sku, item.quantity, item.gift ? "Yes" : "No",
    ])),
  ].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n"
}
