import { Metadata } from "next"

import FeaturedProducts from "@modules/home/components/featured-products"
import Hero from "@modules/home/components/hero"
import { listCollections } from "@lib/data/collections"
import { getRegion, listRegions } from "@lib/data/regions"
import { toJsonLd } from "@lib/util/product-structured-data"
import { getSiteOrigin, listCountryCodes, STORE_NAME } from "@lib/util/site"
import { buildRegionsReturnPolicies } from "@lib/util/store-policies"
import { listProducts } from "@lib/data/products"
import ProductPreview from "@modules/products/components/product-preview"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getPublishedContent } from "@lib/data/florist-content"
import { ContentBlocks } from "@modules/content/blocks"

export const dynamic = "force-dynamic"

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const [origin, regions, content] = await Promise.all([getSiteOrigin(), listRegions(), getPublishedContent("home")])

  return {
    title: STORE_NAME,
    description: content?.document.description,
    robots: content?.document.indexable === false ? { index: false, follow: false } : undefined,
    alternates: {
      canonical: `${origin}/${countryCode}`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}`,
          ])
        ),
        "x-default": origin,
      },
    },
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const region = await getRegion(countryCode)

  const { collections } = await listCollections({
    fields: "id, handle, title",
  })

  if (!collections || !region) {
    return null
  }

  const [{ response: { products } }, content] = await Promise.all([
    listProducts({ countryCode, queryParams: { limit: 4 } }),
    getPublishedContent("home"),
  ])
  const blocks = content?.document.blocks ?? []
  const hero = blocks.find((block) => block.type === "hero")
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const homeUrl = `${origin}/${countryCode}`
  const returnPolicies = buildRegionsReturnPolicies(regions)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: STORE_NAME,
      url: origin,
      ...(returnPolicies.length
        ? { hasMerchantReturnPolicy: returnPolicies }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: homeUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${homeUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <Hero preview={process.env.FLORIST_PREVIEW_CONTENT === "true"} content={hero && {
        title: hero.title,
        description: hero.body,
        image: hero.image,
        linkText: hero.link?.label,
        linkPath: hero.link?.path,
      }} />
      {products.length > 0 && (
        <section className="content-container florist-section" aria-labelledby="home-catalogue-title">
          <div className="florist-section-head">
            <div className="flex flex-col gap-4">
              <p className="florist-eyebrow">The collection</p>
              <h2 id="home-catalogue-title" className="florist-heading">Flowers &amp; <em>gifts</em></h2>
            </div>
            <LocalizedClientLink href="/store" className="florist-link">View all</LocalizedClientLink>
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-8 lg:grid-cols-4">
            {products.map((product) => (
              <li key={product.id}>
                <ProductPreview product={product} region={region} isFeatured />
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!collections.length && (
        <ul className="flex flex-col gap-x-6 py-12">
          <FeaturedProducts collections={collections} region={region} />
        </ul>
      )}
      <ContentBlocks blocks={blocks.filter((block) => block !== hero)} countryCode={countryCode} />
    </>
  )
}
