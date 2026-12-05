import Image from "next/image"
import type { ContentBlock } from "@lib/data/florist-content"
import { getCollectionByHandle } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

type ProductsBlock = Extract<ContentBlock, { type: "products" }>

const SectionHeading = ({ title, body, link }: { title: string; body?: string; link?: { label: string; path: string } }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
    <div className="max-w-2xl space-y-3">
      <h2 className="florist-heading">{title}</h2>
      {body && <p className="florist-intro">{body}</p>}
    </div>
    {link && <LocalizedClientLink href={link.path} className="underline underline-offset-4">{link.label}</LocalizedClientLink>}
  </div>
)

/** Products from a collection or a hand-picked list, in the order the owner chose. */
async function FeaturedProductsBlock({ block, countryCode }: { block: ProductsBlock; countryCode: string }) {
  const region = await getRegion(countryCode)
  if (!region) {
    return null
  }
  let products
  if (block.collection_handle) {
    const collection = await getCollectionByHandle(block.collection_handle).catch(() => null)
    if (!collection) {
      return null
    }
    products = (await listProducts({
      countryCode, queryParams: { collection_id: [collection.id], limit: block.limit },
    })).response.products
  } else {
    const handles = block.product_handles ?? []
    const found = (await listProducts({
      countryCode, queryParams: { handle: handles, limit: handles.length },
    })).response.products
    products = handles.flatMap((handle) => found.filter((product) => product.handle === handle)).slice(0, block.limit)
  }
  if (!products.length) {
    return null
  }
  return (
    <section className="content-container my-12 sm:my-16">
      <SectionHeading title={block.title} body={block.body} link={block.link} />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
        {products.map((product) => (
          <li key={product.id}><ProductPreview product={product} region={region} /></li>
        ))}
      </ul>
    </section>
  )
}

export const ContentBlocks = ({ blocks, countryCode }: { blocks: ContentBlock[]; countryCode: string }) => (
  <>
    {blocks.map((block, index) => {
      switch (block.type) {
      case "announcement":
        return null
      case "products":
        return <FeaturedProductsBlock key={index} block={block} countryCode={countryCode} />
      case "tiles":
        return (
          <section key={index} className="content-container my-12 sm:my-16">
            <SectionHeading title={block.title} />
            <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {block.tiles.map((tile, tileIndex) => (
                <li key={tileIndex}>
                  <LocalizedClientLink href={tile.link.path} className="group block" aria-label={`${tile.title}: ${tile.link.label}`}>
                    <div className="relative aspect-[4/5] overflow-hidden bg-[var(--florist-sand)]">
                      <Image src={tile.image.url} alt={tile.image.alt} fill sizes="(min-width: 1024px) 24vw, 48vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105" />
                    </div>
                    <p className="mt-4 florist-card-title">{tile.title}</p>
                    <p className="mt-1 text-[0.72rem] uppercase tracking-[0.18em] text-[var(--florist-muted)]">{tile.link.label}</p>
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </section>
        )
      case "cards":
        return (
          <section key={index} className="content-container my-12 sm:my-16">
            <SectionHeading title={block.title} />
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {block.cards.map((card, cardIndex) => (
                <li key={cardIndex} className="flex flex-col border border-[var(--florist-border)] bg-[var(--florist-porcelain)]">
                  {card.image && (
                    <div className="relative aspect-[3/2] bg-[var(--florist-sand)]">
                      <Image src={card.image.url} alt={card.image.alt} fill sizes="(min-width: 1024px) 32vw, (min-width: 640px) 48vw, 100vw" className="object-cover" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <h3 className="florist-title">{card.title}</h3>
                    <p className="flex-1 whitespace-pre-line">{card.body}</p>
                    {card.link && <LocalizedClientLink href={card.link.path} className="underline underline-offset-4">{card.link.label}</LocalizedClientLink>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      case "links":
        return (
          <section key={index} className="content-container my-12">
            <h2 className="florist-heading mb-6">{block.title}</h2>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {block.links.map((link, linkIndex) => (
                <li key={linkIndex} className="border border-[var(--florist-border)] p-5">
                  <LocalizedClientLink href={link.path} className="underline underline-offset-4">{link.label}</LocalizedClientLink>
                </li>
              ))}
            </ul>
          </section>
        )
      default:
        return (
          <section key={index} className="content-container my-12 grid gap-8 lg:grid-cols-2">
            <div className="space-y-5 self-center">
              <h2 className="florist-heading">{block.title}</h2>
              {block.body && <p className="florist-intro whitespace-pre-line">{block.body}</p>}
              {block.link && <LocalizedClientLink href={block.link.path} className="florist-action">{block.link.label}</LocalizedClientLink>}
            </div>
            {block.image && (
              <div className="relative aspect-[4/3] bg-[var(--florist-sand)]">
                <Image src={block.image.url} alt={block.image.alt} fill sizes="(min-width: 1024px) 48vw, 100vw" className="object-cover" />
              </div>
            )}
          </section>
        )
      }
    })}
  </>
)
