import "server-only"
import { getCacheTag, setCartId } from "@lib/data/cookies"
import { revalidateTag } from "next/cache"

export const MAX_LINE_ITEM_QUANTITY = 100

/** Stores the cart in the shopper's cookie and clears cached cart reads. */
export const activateCart = async (cartId: string) => {
  await setCartId(cartId)
  const cartCacheTag = await getCacheTag("carts")
  if (cartCacheTag) {
    revalidateTag(cartCacheTag, { expire: 0 })
  }
}
