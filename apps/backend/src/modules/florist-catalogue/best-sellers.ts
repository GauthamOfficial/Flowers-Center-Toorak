import type { BigNumberInput, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MathBN, Modules } from "@medusajs/framework/utils"
import type { IEventBusModuleService } from "@medusajs/framework/types"
import { FLORIST_CATALOGUE_MODULE } from "."
import type FloristCatalogueService from "./service"

export const BEST_SELLER_WINDOW_DAYS = 90
const pageSize = 200

type SalesOrder = {
  status: string
  items?: ({ product_id?: string | null; quantity: BigNumberInput } | null)[] | null
  payment_collections?: ({ captured_amount?: BigNumberInput | null } | null)[] | null
}

const excluded = new Set(["canceled", "draft", "archived"])

/**
 * Units sold per product across paid orders that are not cancelled, draft or
 * archived. An order counts as paid once any amount has been captured.
 */
export function unitsByProduct(orders: SalesOrder[]) {
  const units = new Map<string, number>()
  for (const order of orders) {
    if (excluded.has(order.status)) continue
    const captured = MathBN.sum(0, ...(order.payment_collections ?? [])
      .map((collection) => MathBN.convert(collection?.captured_amount ?? 0)))
    if (!MathBN.gt(captured, 0)) continue
    for (const item of order.items ?? []) {
      if (!item?.product_id) continue
      units.set(item.product_id, (units.get(item.product_id) ?? 0) + Number(MathBN.convert(item.quantity)))
    }
  }
  return units
}

/**
 * Rebuilds the best-seller ranking and re-indexes products whose count changed.
 * Pass reindexAll to re-index every ranked product, for example after a search
 * index rebuild.
 */
export async function refreshBestSellers(scope: MedusaContainer, { now = new Date(), reindexAll = false } = {}) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const since = new Date(now.getTime() - BEST_SELLER_WINDOW_DAYS * 86_400_000)
  const orders: SalesOrder[] = []
  for (let skip = 0; ; skip += pageSize) {
    const { data } = await query.graph({
      entity: "order",
      fields: ["status", "items.product_id", "items.quantity", "payment_collections.captured_amount"],
      filters: { created_at: { $gte: since } },
      pagination: { skip, take: pageSize, order: { created_at: "ASC" } },
    })
    orders.push(...(data as unknown as SalesOrder[]))
    if (data.length < pageSize) break
  }
  const units = unitsByProduct(orders)

  const catalogue = scope.resolve<FloristCatalogueService>(FLORIST_CATALOGUE_MODULE)
  const existing = await catalogue.listFloristProductSales({}, { take: null })
  const byProduct = new Map(existing.map((row) => [row.product_id, row]))
  const changed: string[] = []
  const creates: { product_id: string; units: number; window_days: number; computed_at: Date }[] = []
  const updates: { id: string; units: number; window_days: number; computed_at: Date }[] = []
  for (const productId of new Set([...units.keys(), ...byProduct.keys()])) {
    const count = units.get(productId) ?? 0
    const row = byProduct.get(productId)
    if (!row) {
      creates.push({ product_id: productId, units: count, window_days: BEST_SELLER_WINDOW_DAYS, computed_at: now })
      changed.push(productId)
    } else if (row.units !== count) {
      updates.push({ id: row.id, units: count, window_days: BEST_SELLER_WINDOW_DAYS, computed_at: now })
      changed.push(productId)
    }
  }
  if (creates.length) await catalogue.createFloristProductSales(creates)
  if (updates.length) await catalogue.updateFloristProductSales(updates)
  const reindex = reindexAll ? [...new Set([...units.keys(), ...byProduct.keys()])] : changed
  if (reindex.length) {
    const events = scope.resolve<IEventBusModuleService>(Modules.EVENT_BUS)
    await events.emit({ name: "florist-product-sales.updated", data: reindex.map((id) => ({ id })) })
  }
  return { products: units.size, changed: changed.length }
}
