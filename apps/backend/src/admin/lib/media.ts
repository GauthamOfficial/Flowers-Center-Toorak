export type MediaAsset = {
  id: string
  url: string
  filename: string
  alt: string
  width: number
  height: number
  size: number
  created_at: string
}
export type MediaPage = { media: MediaAsset[]; count: number; offset: number; limit: number }

const accepted = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic", "image/heif", "image/tiff"]
export const imageAccept = accepted.join(",")
export const maxImageMb = 15

const failure = async (response: Response) => {
  const data = await response.json().catch(() => ({}))
  return new Error(data.message ?? "The request could not be completed.")
}

/**
 * Uploads through Medusa's own upload endpoint, where the florist file provider
 * converts each image to WebP, then records the results in the media library.
 */
export async function uploadImages(files: File[], alt: string) {
  const tooLarge = files.find((file) => file.size > maxImageMb * 1024 * 1024)
  if (tooLarge) {
    throw new Error(`${tooLarge.name} is larger than ${maxImageMb} MB.`)
  }
  // One file per request keeps each request under the proxy's upload size limit.
  const stored: { id: string; url: string }[] = []
  for (const file of files) {
    const form = new FormData()
    form.append("files", file)
    const upload = await fetch("/admin/uploads", { method: "POST", credentials: "same-origin", body: form })
    if (!upload.ok) {
      const error = await failure(upload)
      throw new Error(`${file.name}: ${error.message}`)
    }
    stored.push(...(await upload.json() as { files: { id: string; url: string }[] }).files)
  }
  const register = await fetch("/admin/florist/media", {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ files: stored.map(({ id, url }) => ({ id, url })), alt }),
  })
  if (!register.ok) {
    throw await failure(register)
  }
  return (await register.json() as { media: MediaAsset[] }).media
}

export async function deleteMedia(id: string) {
  const response = await fetch(`/admin/florist/media/${id}`, { method: "DELETE", credentials: "same-origin" })
  if (!response.ok) {
    throw await failure(response)
  }
}

export const formatBytes = (size: number) =>
  size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} KB`

/**
 * Uploads one image through the WebP provider without adding it to the media
 * library, for records such as delivery photos. Returns the stored URL.
 */
export async function uploadSingleImage(file: File) {
  if (file.size > maxImageMb * 1024 * 1024) {
    throw new Error(`${file.name} is larger than ${maxImageMb} MB.`)
  }
  const form = new FormData()
  form.append("files", file)
  const response = await fetch("/admin/uploads", { method: "POST", credentials: "same-origin", body: form })
  if (!response.ok) {
    throw await failure(response)
  }
  const { files } = await response.json() as { files: { url: string }[] }
  return files[0].url
}
