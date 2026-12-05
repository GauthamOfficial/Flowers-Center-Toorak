import { MedusaError } from "@medusajs/framework/utils"
import sharp from "sharp"

export type ImageOptions = {
  /** Longest edge after resizing. Smaller images are never enlarged. */
  max_dimension: number
  /** WebP quality, 1 to 100. */
  quality: number
  /** Largest accepted upload, in bytes. */
  max_bytes: number
}

export const defaultImageOptions: ImageOptions = {
  max_dimension: 2560,
  quality: 82,
  max_bytes: 15 * 1024 * 1024,
}

// Raster formats accepted from Admin. Detection uses the file's bytes, not its name.
const rasterFormats = new Set(["jpeg", "png", "webp", "gif", "avif", "tiff", "heif"])
// Spreadsheet exports and product imports are the only non-image files the store needs.
const documentTypes = new Set(["text/csv", "application/csv", "application/vnd.ms-excel", "text/plain"])
const imageName = /\.(jpe?g|jfif|png|webp|gif|avif|tiff?|heic|heif|svgz?|bmp|ico)$/i
// Decoding pixel floods is bounded; 50 megapixels covers any real product photograph.
const maxInputPixels = 50_000_000

export type UploadKind = "image" | "document"

/**
 * Decides how an upload is handled from its declared type and name. The image
 * branch re-checks the actual bytes, so a renamed file cannot slip through.
 */
export function classifyUpload(filename: string, mimeType: string | undefined): UploadKind {
  const type = (mimeType ?? "").toLowerCase().split(";")[0].trim()
  if (type === "image/svg+xml" || /\.svgz?$/i.test(filename)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA,
      "SVG files are not accepted. Upload a JPEG, PNG, WebP, AVIF or GIF image.")
  }
  if (type.startsWith("image/") || imageName.test(filename)) {
    return "image"
  }
  if (documentTypes.has(type) && /\.csv$/i.test(filename)) {
    return "document"
  }
  throw new MedusaError(MedusaError.Types.INVALID_DATA,
    "This file type is not accepted. Upload an image, or a CSV file for imports.")
}

/** Decodes the file module's string content: base64 when it round-trips, otherwise binary. */
export function decodeContent(content: string | Buffer) {
  if (Buffer.isBuffer(content)) return content
  const base64 = Buffer.from(content, "base64")
  return base64.toString("base64") === content ? base64 : Buffer.from(content, "binary")
}

export const webpName = (filename: string) => {
  const base = filename.replace(/\\/g, "/").split("/").pop() ?? "image"
  const stem = base.replace(/\.[^.]*$/, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 80)
  return `${stem || "image"}.webp`
}

/**
 * Converts an uploaded image to WebP: validates the real format, applies the
 * camera orientation, strips metadata such as GPS location, and limits size.
 * Animated GIF and WebP stay animated.
 */
export async function convertToWebp(input: Buffer, filename: string, options: ImageOptions = defaultImageOptions) {
  if (input.length > options.max_bytes) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA,
      `Images must be ${Math.floor(options.max_bytes / 1024 / 1024)} MB or smaller.`)
  }
  let format: string | undefined
  let pages = 1
  try {
    const metadata = await sharp(input, { limitInputPixels: maxInputPixels }).metadata()
    format = metadata.format
    pages = metadata.pages ?? 1
  } catch {
    format = undefined
  }
  if (!format || !rasterFormats.has(format)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA,
      "The file is not a supported image. Upload a JPEG, PNG, WebP, AVIF or GIF image.")
  }

  const animated = pages > 1 && (format === "gif" || format === "webp")
  try {
    const { data, info } = await sharp(input, { animated, limitInputPixels: maxInputPixels, failOn: "error" })
      .rotate()
      .resize({
        width: options.max_dimension, height: options.max_dimension,
        fit: "inside", withoutEnlargement: true,
      })
      .webp({ quality: options.quality, effort: 4 })
      .toBuffer({ resolveWithObject: true })
    return {
      buffer: data,
      filename: webpName(filename),
      mimeType: "image/webp",
      width: info.width,
      height: animated && info.pageHeight ? info.pageHeight : info.height,
      size: data.length,
    }
  } catch (error) {
    if (error instanceof MedusaError) throw error
    throw new MedusaError(MedusaError.Types.INVALID_DATA,
      "The image could not be processed. It may be damaged or too large; try exporting it again as JPEG or PNG.")
  }
}
