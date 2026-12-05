import { Suspense } from "react"

import VariantImageGallery from "@modules/products/components/image-gallery/variant-image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductTabs from "@modules/products/components/product-tabs"
import RelatedProducts from "@modules/products/components/related-products"
import ProductInfo from "@modules/products/templates/product-info"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import type { StoreProductWithFloristProfile } from "@lib/data/products"
import { listGiftChoices } from "@lib/data/florist-gifts"

type ProductTemplateProps = {
  product: StoreProductWithFloristProfile
  region: HttpTypes.StoreRegion
  countryCode: string
}

const ProductTemplate = async ({
  product,
  region,
  countryCode,
}: ProductTemplateProps) => {
  if (!product || !product.id) {
    return notFound()
  }
  const gifts = await listGiftChoices(product.id, countryCode)

  return (
    <>
      <div
        className="content-container grid gap-10 py-8 small:py-14 lg:grid-cols-12 lg:gap-16"
        data-testid="product-container"
      >
        <div className="lg:col-span-7">
          <VariantImageGallery product={product} />
        </div>
        <div className="flex flex-col gap-10 lg:col-span-5 lg:sticky lg:top-32 lg:self-start">
          <ProductInfo product={product} />
          <ProductActions product={product} region={region} giftChoices={gifts}
            giftOnly={product.florist_product_profile?.gift_only === true} />
          <ul className="grid gap-3 border-y border-[var(--florist-border)] py-6 text-sm font-light">
            <li className="flex gap-3"><span aria-hidden="true" className="text-[var(--florist-brass)]">✦</span>Choose your delivery date and time at checkout</li>
            <li className="flex gap-3"><span aria-hidden="true" className="text-[var(--florist-brass)]">✦</span>Add a personal card message to your order</li>
            <li className="flex gap-3"><span aria-hidden="true" className="text-[var(--florist-brass)]">✦</span>Delivered, or ready to collect, on the day you choose</li>
          </ul>
          <ProductTabs product={product} />
        </div>
      </div>
      <div
        className="content-container florist-section border-t border-[var(--florist-border)]"
        data-testid="related-products-container"
      >
        <Suspense fallback={<SkeletonRelatedProducts />}>
          <RelatedProducts product={product} countryCode={countryCode} />
        </Suspense>
      </div>
    </>
  )
}

export default ProductTemplate
