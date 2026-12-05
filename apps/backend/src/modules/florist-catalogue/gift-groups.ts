import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { FLORIST_CATALOGUE_MODULE } from "."
import type FloristCatalogueService from "./service"

const groupKey = "florist_gift_group"
const roleKey = "florist_gift_role"
export type GiftRole = "bouquet" | "gift"
export type GiftLine = {
  id: string
  product_id?: string | null
  variant_id?: string | null
  quantity: number
  metadata?: Record<string, unknown> | null
}

export function giftMetadata(group: string, role: GiftRole) {
  return { [groupKey]: group, [roleKey]: role }
}

export function hasGiftMetadata(metadata: unknown) {
  return Boolean(metadata && typeof metadata === "object" && (groupKey in metadata || roleKey in metadata))
}

export function giftLink(line: Pick<GiftLine, "metadata">) {
  const group = line.metadata?.[groupKey]
  const role = line.metadata?.[roleKey]
  return typeof group === "string" && /^[a-f0-9-]{36}$/i.test(group) &&
    (role === "bouquet" || role === "gift") ? { group, role } : null
}

export async function eligibleGiftVariants(scope: MedusaContainer, productId: string, channelIds: string[]) {
  if (!channelIds.length) return []
  const catalogue = scope.resolve<FloristCatalogueService>(FLORIST_CATALOGUE_MODULE)
  const [profile] = await catalogue.listFloristProductProfiles({ product_id: productId })
  if (!profile?.gift_variant_ids.length) return []
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.id", "product.status", "product.sales_channels.id", "product.is_giftcard"],
    filters: { id: profile.gift_variant_ids },
  })
  const publicVariants = variants.filter(({ product }) => product && product.status === "published" &&
    !product.is_giftcard && product.id !== productId &&
    product.sales_channels?.some((channel) => channel && channelIds.includes(channel.id)))
  return profile.gift_variant_ids.flatMap((id) => {
    const variant = publicVariants.find((entry) => entry.id === id)
    return variant?.product ? [{ variant_id: id, product_id: variant.product.id }] : []
  })
}

export function assertGiftQuantities(items: GiftLine[]) {
  const groups = new Map<string, GiftLine[]>()
  for (const item of items) {
    const link = giftLink(item)
    if (!link) {
      if (hasGiftMetadata(item.metadata)) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "The selected gift link is invalid.")
      }
      continue
    }
    const rows = groups.get(link.group) ?? []
    rows.push(item)
    groups.set(link.group, rows)
  }
  for (const rows of groups.values()) {
    const parents = rows.filter((item) => giftLink(item)?.role === "bouquet")
    const gifts = rows.filter((item) => giftLink(item)?.role === "gift")
    if (parents.length !== 1 || new Set(gifts.map((item) => item.variant_id)).size !== gifts.length ||
        gifts.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > parents[0].quantity)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "Adjust the linked gift quantities or remove the gifts first.")
    }
  }
}

export async function validateCheckoutGifts(scope: MedusaContainer, channel: string, items: GiftLine[]) {
  assertGiftQuantities(items)
  await requireStandaloneAvailability(scope, items)
  const groups = new Map(items.flatMap((item) => {
    const link = giftLink(item)
    return link?.role === "bouquet" ? [[link.group, item] as const] : []
  }))
  const checked = new Map<string, Awaited<ReturnType<typeof eligibleGiftVariants>>>()
  for (const line of items) {
    const link = giftLink(line)
    if (link?.role !== "gift") continue
    const parentProduct = groups.get(link.group)?.product_id
    if (!parentProduct) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "A gift no longer has a matching product.")
    }
    if (!checked.has(parentProduct)) {
      checked.set(parentProduct, await eligibleGiftVariants(scope, parentProduct, [channel]))
    }
    if (!checked.get(parentProduct)?.some((gift) => gift.variant_id === line.variant_id)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "Remove the gift that is no longer available for this product.")
    }
  }
}

export async function requireStandaloneAvailability(
  scope: MedusaContainer, items: Pick<GiftLine, "variant_id" | "metadata">[]
) {
  const variants = [...new Set(items.flatMap((item) =>
    item.variant_id && giftLink(item)?.role !== "gift" ? [item.variant_id] : []
  ))]
  if (!variants.length) return
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant", fields: ["product_id"], filters: { id: variants },
  })
  const productIds = [...new Set(data.flatMap((item) => item.product_id ? [item.product_id] : []))]
  if (!productIds.length) return
  const catalogue = scope.resolve<FloristCatalogueService>(FLORIST_CATALOGUE_MODULE)
  const [restricted] = await catalogue.listFloristProductProfiles({ product_id: productIds, gift_only: true }, { take: 1 })
  if (restricted) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "This product is available only as a linked gift.")
  }
}
