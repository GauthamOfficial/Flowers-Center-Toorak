import { clx } from "@modules/common/components/ui"
import Image from "next/image"
import React from "react"

type ThumbnailProps = {
  thumbnail?: string | null
  images?: { url?: string }[] | null
  size?: "small" | "medium" | "large" | "full" | "square"
  isFeatured?: boolean
  className?: string
  alt?: string
  "data-testid"?: string
}

/** Product image in a linen frame with a slow zoom on hover. Portrait 4:5 unless square. */
const Thumbnail: React.FC<ThumbnailProps> = ({
  thumbnail,
  images,
  size = "small",
  className,
  alt = "",
  "data-testid": dataTestid,
}) => {
  const initialImage = thumbnail || images?.[0]?.url

  return (
    <div
      className={clx(
        "florist-card-media",
        {
          "!aspect-square": size === "square",
          "w-[180px]": size === "small",
          "w-[290px]": size === "medium",
          "w-[440px]": size === "large",
          "w-full": size === "full" || size === "square",
        },
        className
      )}
      data-testid={dataTestid}
    >
      {initialImage ? (
        <Image
          src={initialImage}
          alt={alt ?? ""}
          className="absolute inset-0 object-cover object-center"
          draggable={false}
          quality={70}
          sizes="(max-width: 576px) 50vw, (max-width: 992px) 33vw, 25vw"
          fill
        />
      ) : (
        <BotanicalPlaceholder />
      )}
    </div>
  )
}

/** Shown until the florist adds a photo: a quiet line drawing rather than a broken-image icon. */
export const BotanicalPlaceholder = () => (
  <div className="florist-placeholder" aria-hidden="true">
    <svg viewBox="0 0 120 160" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M60 158V62" />
      <path d="M60 120c-14-4-24-14-27-28 14 2 24 11 27 28Z" />
      <path d="M60 104c13-5 22-15 24-29-13 3-22 13-24 29Z" />
      <circle cx="60" cy="40" r="12" />
      <path d="M60 28c-6-10-2-22 0-26 2 4 6 16 0 26Z" />
      <path d="M48 40c-11-2-19 4-22 7 4 2 14 5 22-7Z" />
      <path d="M72 40c11-2 19 4 22 7-4 2-14 5-22-7Z" />
      <path d="M52 50c-7 8-6 17-5 21 4-2 10-9 5-21Z" />
      <path d="M68 50c7 8 6 17 5 21-4-2-10-9-5-21Z" />
    </svg>
  </div>
)

export default Thumbnail
