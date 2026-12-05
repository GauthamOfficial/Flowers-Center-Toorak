import Image from "next/image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import editorialPreview from "../../../../../public/florist-editorial-preview.jpg"

export type HeroContent = {
  title: string
  description?: string
  image?: { url: string; alt: string }
  linkText?: string
  linkPath?: string
}

// Each promise describes something the checkout really offers.
const promises = [
  { title: "Choose your date", text: "Pick a delivery day and time at checkout" },
  { title: "A personal note", text: "Add a card message and gifts to any order" },
  { title: "Arranged by hand", text: "Every piece made in our Toorak studio" },
  { title: "Secure checkout", text: "Encrypted card payments" },
]

const Hero = ({ content, preview }: { content?: HeroContent; preview: boolean }) => {
  return (
    <>
      <section className="florist-hero" aria-labelledby="home-title">
        <div className="florist-hero-copy">
          <p className="florist-eyebrow">Florist · Toorak, Melbourne</p>
          <h1 id="home-title" className="florist-display">
            {content?.title ?? <>Seasonal flowers, <em>beautifully</em> arranged</>}
          </h1>
          <p className="florist-intro">
            {content?.description ??
              "Hand-tied bouquets and arrangements from our studio, delivered on the day you choose or ready to collect."}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <LocalizedClientLink href={content?.linkPath ?? "/store"} className="florist-action">
              {content?.linkText ?? "Shop flowers"}
            </LocalizedClientLink>
            <LocalizedClientLink href="/shipping" className="florist-action-ghost">
              Delivery &amp; pickup
            </LocalizedClientLink>
          </div>
        </div>
        {(content?.image || preview) && (
          <div className="florist-hero-media">
            <Image
              src={content?.image?.url ?? editorialPreview}
              alt={content?.image?.alt ?? "Cream garden roses and plum flowers on a florist’s workbench"}
              fill
              sizes="(min-width: 1024px) 56vw, 100vw"
              className="object-cover"
              unoptimized={!content?.image}
              preload
            />
          </div>
        )}
      </section>
      <ul className="florist-promises" aria-label="Why order with us">
        {promises.map((promise) => (
          <li key={promise.title} className="florist-promise">
            <strong>{promise.title}</strong>
            <span>{promise.text}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

export default Hero
