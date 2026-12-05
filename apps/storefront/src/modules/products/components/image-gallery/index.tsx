import { HttpTypes } from "@medusajs/types"
import { BotanicalPlaceholder } from "@modules/products/components/thumbnail"
import Image from "next/image"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
  title?: string
}

/** First image full width, the rest in pairs. A drawn placeholder until photos are added. */
const ImageGallery = ({ images, title = "Product" }: ImageGalleryProps) => {
  const shown = images.filter((image) => Boolean(image.url))
  if (!shown.length) {
    return (
      <div className="florist-card-media" data-testid="product-gallery-empty">
        <BotanicalPlaceholder />
      </div>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      {shown.map((image, index) => (
        <div
          key={image.id}
          id={image.id}
          className={index === 0 ? "florist-card-media col-span-2" : "florist-card-media"}
        >
          <Image
            src={image.url}
            priority={index === 0}
            className="absolute inset-0 object-cover"
            alt={index === 0 ? title : `${title}, view ${index + 1}`}
            fill
            sizes={index === 0 ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 29vw, 50vw"}
          />
        </div>
      ))}
    </div>
  )
}

export default ImageGallery
