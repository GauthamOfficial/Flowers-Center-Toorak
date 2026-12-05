import { updateLineItemInCartWorkflow } from "@medusajs/medusa/core-flows"
import { MedusaError } from "@medusajs/framework/utils"
import { assertGiftQuantities, giftLink, type GiftLine } from "../modules/florist-catalogue/gift-groups"

updateLineItemInCartWorkflow.hooks.validate(({ cart, input }) => {
  const items = ((cart.items ?? []) as Array<GiftLine | null>).filter((item) => item != null)
  const target = items.find((item) => item.id === input.item_id)
  if (!target || !giftLink(target)) return
  if (input.update.metadata !== undefined) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Linked gift details cannot be overwritten.")
  }
  const quantity = Number(input.update.quantity ?? target.quantity)
  if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 100) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter a whole quantity between 0 and 100.")
  }
  assertGiftQuantities(items.flatMap((item) => item.id !== target.id ? [item] : quantity ? [{ ...item, quantity }] : []))
})
