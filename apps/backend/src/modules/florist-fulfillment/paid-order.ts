import type { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"

type OrderPayment = {
  status?: string | null
  total?: BigNumberInput | null
  currency_code?: string | null
  payment_collections?: (null | {
    currency_code?: string | null
    captured_amount?: BigNumberInput | null
    refunded_amount?: BigNumberInput | null
  })[] | null
}

export function isPaidFloristOrder(order: OrderPayment) {
  return Boolean(order.currency_code && order.status !== "canceled" && order.payment_collections?.some((collection) =>
    collection?.currency_code === order.currency_code &&
    MathBN.gt(collection?.captured_amount ?? 0, collection?.refunded_amount ?? 0) &&
    MathBN.eq(collection?.captured_amount ?? 0, order.total ?? 0)
  ))
}
