"use client"

import { getQuickView } from "@lib/data/quick-view"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Modal from "@modules/common/components/modal"
import ProductActions from "@modules/products/components/product-actions"
import Thumbnail from "@modules/products/components/thumbnail"
import { useParams } from "next/navigation"
import { useState } from "react"

type QuickViewData = NonNullable<Awaited<ReturnType<typeof getQuickView>>>

/**
 * Opens a product in a dialog with its photo, price, options, gifts and
 * add-to-cart, without leaving the listing. Loads the product only when opened.
 */
export default function QuickView({ handle, title }: { handle: string; title: string }) {
  const countryCode = useParams().countryCode as string
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<QuickViewData | null>(null)
  const [failed, setFailed] = useState(false)

  const show = async () => {
    setOpen(true)
    if (data) return
    setFailed(false)
    try {
      const result = await getQuickView(handle, countryCode)
      if (result) setData(result)
      else setFailed(true)
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        className="w-full border border-[var(--florist-border)] bg-[rgba(255,253,249,.94)] px-3 py-2.5 text-[0.7rem] font-medium uppercase tracking-[0.18em] backdrop-blur transition-all duration-300 hover:bg-[var(--florist-green)] hover:text-[var(--florist-porcelain)] focus-visible:opacity-100 small:translate-y-2 small:opacity-0 small:group-hover:translate-y-0 small:group-hover:opacity-100 small:group-focus-within:translate-y-0 small:group-focus-within:opacity-100"
        aria-haspopup="dialog"
        aria-label={`Quick view: ${title}`}
        data-testid="quick-view-button"
      >
        Quick view
      </button>
      <Modal isOpen={open} close={() => setOpen(false)} size="large" data-testid="quick-view-modal">
        <div className="overflow-y-auto">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="florist-title text-2xl">{data?.product.title ?? title}</h2>
            <button type="button" onClick={() => setOpen(false)} className="underline text-small-regular" aria-label="Close quick view">
              Close
            </button>
          </div>
          {failed && <p role="alert">This product could not be loaded. Open the product page instead.</p>}
          {!data && !failed && <p role="status">Loading…</p>}
          {data && (
            <div className="grid gap-6 small:grid-cols-2">
              <Thumbnail thumbnail={data.product.thumbnail} images={data.product.images} size="square" />
              <div className="flex flex-col gap-4">
                {data.product.description && (
                  <p className="line-clamp-4 text-small-regular text-ui-fg-subtle">{data.product.description}</p>
                )}
                <ProductActions
                  product={data.product}
                  region={data.region}
                  giftChoices={data.gifts}
                  giftOnly={data.product.florist_product_profile?.gift_only === true}
                  compact
                />
                <LocalizedClientLink href={`/products/${handle}`} className="underline underline-offset-4 text-small-regular">
                  View full details
                </LocalizedClientLink>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
