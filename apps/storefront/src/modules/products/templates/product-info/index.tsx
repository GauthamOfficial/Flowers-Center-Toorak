import type { StoreProductWithFloristProfile } from "@lib/data/products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type ProductInfoProps = {
  product: StoreProductWithFloristProfile
}

const ProductInfo = ({ product }: ProductInfoProps) => {
  const profile = product.florist_product_profile
  const chips = [...(profile?.occasions ?? []), ...(profile?.flower_types ?? []), ...(profile?.colours ?? [])]
  const notes = [
    { label: "Care", value: profile?.care_instructions },
    { label: "Seasonal substitutions", value: profile?.seasonal_substitution_notes },
  ].filter(({ value }) => Boolean(value))

  return (
    <div id="product-info" className="flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="text-xs uppercase tracking-[0.18em] text-[var(--florist-muted)]">
        <LocalizedClientLink href="/store" className="hover:text-[var(--florist-ink)]">Shop</LocalizedClientLink>
        {product.collection && (
          <>
            <span className="mx-2" aria-hidden="true">/</span>
            <LocalizedClientLink href={`/collections/${product.collection.handle}`} className="hover:text-[var(--florist-ink)]">
              {product.collection.title}
            </LocalizedClientLink>
          </>
        )}
      </nav>
      <h1 className="font-serif text-[clamp(2.4rem,3.6vw,3.4rem)] font-normal leading-[1.02] tracking-[-0.015em]" data-testid="product-title">
        {product.title}
      </h1>
      {product.description && (
        <p className="florist-intro whitespace-pre-line" data-testid="product-description">
          {product.description}
        </p>
      )}
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Occasions, flowers and colours">
          {chips.map((chip) => <li key={chip} className="florist-chip">{chip}</li>)}
        </ul>
      )}
      {notes.length > 0 && (
        <dl className="grid gap-4 border-t border-[var(--florist-border)] pt-5 text-sm">
          {notes.map(({ label, value }) => (
            <div key={label}>
              <dt className="florist-footer-heading !text-[var(--florist-muted)]">{label}</dt>
              <dd className="mt-2 whitespace-pre-line font-light leading-relaxed">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

export default ProductInfo
