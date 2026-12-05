import { addToCartWorkflow, acquireLockStep, deleteLineItemsWorkflow, releaseLockStep } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { checkoutChannel } from "../lib/florist-cart-grant"
import { eligibleGiftVariants, giftLink, giftMetadata } from "../modules/florist-catalogue/gift-groups"

type AddGiftItems = {
  cart_id: string
  group_id: string
  variant_id: string
  quantity: number
  gift_variant_ids: string[]
}

const prepareFloristGiftAdd = createStep("prepare-florist-gift-add", async (input: AddGiftItems, { container }) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({
    entity: "cart", fields: ["id", "sales_channel_id", "items.id", "items.variant_id", "items.quantity", "items.metadata"],
    filters: { id: input.cart_id },
  })
  if (!cart?.sales_channel_id || cart.sales_channel_id !== checkoutChannel()) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Florist checkout is unavailable for this cart.")
  }
  const existing = (cart.items ?? []).filter((line) => line && giftLink(line)?.group === input.group_id)
  if (existing.length) {
    const parent = existing.find((line) => line && giftLink(line)?.role === "bouquet")
    const children = existing.filter((line) => line && giftLink(line)?.role === "gift")
    if (parent?.variant_id === input.variant_id && parent.quantity === input.quantity &&
        children.length === input.gift_variant_ids.length &&
        children.every((line) => line?.quantity === 1 && input.gift_variant_ids.includes(line.variant_id ?? ""))) {
      return new StepResponse([])
    }
    throw new MedusaError(MedusaError.Types.CONFLICT, "This gift selection already belongs to a cart group.")
  }

  const { data: [base] } = await query.graph({
    entity: "product_variant", fields: ["id", "product.id", "product.status", "product.sales_channels.id"],
    filters: { id: input.variant_id },
  })
  const product = base?.product
  if (!product || product.status !== "published" ||
      !product.sales_channels?.some((channel) => channel?.id === cart.sales_channel_id)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "The selected product is unavailable.")
  }
  const gifts = await eligibleGiftVariants(container, product.id, [cart.sales_channel_id])
  if (input.gift_variant_ids.some((id) => !gifts.some((gift) => gift.variant_id === id))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "A selected gift is no longer available for this product.")
  }
  return new StepResponse([
    { variant_id: input.variant_id, quantity: input.quantity, metadata: giftMetadata(input.group_id, "bouquet") },
    ...input.gift_variant_ids.map((id) => ({
      variant_id: id, quantity: 1, metadata: giftMetadata(input.group_id, "gift"),
    })),
  ])
})

export const addFloristGiftItemsWorkflow = createWorkflow("add-florist-gift-items", (input: AddGiftItems) => {
  acquireLockStep({ key: input.cart_id, timeout: 3, ttl: 20 })
  const items = prepareFloristGiftAdd(input)
  when("add-new-florist-gift-group", { items }, ({ items }) => items.length > 0).then(() => {
    addToCartWorkflow.runAsStep({ input: { cart_id: input.cart_id, items } })
  })
  releaseLockStep({ key: input.cart_id })
  return new WorkflowResponse(undefined)
})

type RemoveGiftItems = { cart_id: string; line_id: string }

const resolveFloristGiftRemoval = createStep("resolve-florist-gift-removal", async (
  input: RemoveGiftItems, { container }
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({
    entity: "cart", fields: ["id", "sales_channel_id", "completed_at", "items.id", "items.metadata"],
    filters: { id: input.cart_id },
  })
  if (!cart || cart.sales_channel_id !== checkoutChannel()) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Florist checkout is unavailable for this cart.")
  }
  if (cart.completed_at) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "This cart is already completed.")
  }
  const items = (cart.items ?? []).filter((item) => item != null)
  const selected = items.find((item) => item.id === input.line_id)
  if (!selected) return new StepResponse([])
  const link = giftLink(selected)
  return new StepResponse(link?.role === "bouquet"
    ? items.filter((item) => giftLink(item)?.group === link.group).map((item) => item.id)
    : [selected.id])
})

export const removeFloristGiftItemsWorkflow = createWorkflow("remove-florist-gift-items", (input: RemoveGiftItems) => {
  acquireLockStep({ key: input.cart_id, timeout: 3, ttl: 20 })
  const ids = resolveFloristGiftRemoval(input)
  when("delete-existing-florist-cart-lines", { ids }, ({ ids }) => ids.length > 0).then(() => {
    deleteLineItemsWorkflow.runAsStep({ input: { cart_id: input.cart_id, ids } })
  })
  releaseLockStep({ key: input.cart_id })
  return new WorkflowResponse(transform({ ids }, ({ ids }) => ({ removed_ids: ids })))
})
