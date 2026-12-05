import type { StoreProductWithFloristProfile } from "@lib/data/products"
import { Heading, Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type ProductInfoProps = {
  product: StoreProductWithFloristProfile
}

const ProductInfo = ({ product }: ProductInfoProps) => {
  const profile = product.florist_product_profile
  const details = [
    { label: "Flowers", value: profile?.flower_types?.join(", ") },
    { label: "Occasions", value: profile?.occasions?.join(", ") },
    { label: "Colours", value: profile?.colours?.join(", ") },
    { label: "Care instructions", value: profile?.care_instructions },
    { label: "Seasonal substitutions", value: profile?.seasonal_substitution_notes },
  ].filter(({ value }) => Boolean(value))

  return (
    <div id="product-info">
      <div className="flex flex-col gap-y-4 lg:max-w-[500px] mx-auto">
        {product.collection && (
          <LocalizedClientLink
            href={`/collections/${product.collection.handle}`}
            className="text-medium text-ui-fg-muted hover:text-ui-fg-subtle"
          >
            {product.collection.title}
          </LocalizedClientLink>
        )}
        <Heading
          level="h1"
          className="text-3xl leading-10 text-ui-fg-base"
          data-testid="product-title"
        >
          {product.title}
        </Heading>

        <Text
          className="text-medium text-ui-fg-subtle whitespace-pre-line"
          data-testid="product-description"
        >
          {product.description}
        </Text>
        {details.length > 0 && (
          <dl className="grid gap-3 text-small-regular">
            {details.map(({ label, value }) => (
              <div key={label}>
                <dt className="font-medium">{label}</dt>
                <dd className="text-ui-fg-subtle whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  )
}

export default ProductInfo
