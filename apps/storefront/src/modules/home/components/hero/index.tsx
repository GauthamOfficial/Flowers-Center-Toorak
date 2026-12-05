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

const Hero = ({ content, preview }: { content?: HeroContent; preview: boolean }) => {
  return (
    <section className="florist-hero" aria-labelledby="home-title">
      <div className="florist-hero-copy">
        <p className="florist-eyebrow">Flowers Center Toorak</p>
        <h1 id="home-title" className="florist-display">
          {content?.title ?? "Flowers for the occasion"}
        </h1>
        {content?.description && <p className="florist-intro">{content.description}</p>}
        <LocalizedClientLink href={content?.linkPath ?? "/store"} className="florist-action">
          {content?.linkText ?? "Shop all flowers"}
        </LocalizedClientLink>
      </div>
      {(content?.image || preview) && (
        <div className="florist-hero-media">
          <Image
            src={content?.image?.url ?? editorialPreview}
            alt={content?.image?.alt ?? "Cream garden roses and plum flowers on a florist’s workbench"}
            fill
            sizes="(min-width: 1024px) 58vw, 100vw"
            className="object-cover"
            unoptimized={!content?.image}
            preload
          />
        </div>
      )}
    </section>
  )
}

export default Hero
