import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import sharp from "sharp"
import { contentService } from "./documents"
import { isApprovedMediaUrl } from "./media-url"
import { SITE_SETTINGS_KEY } from "./settings"

export type UploadedFile = { id: string; url: string }

/** The stored key must be the last part of the public URL, so a file cannot be registered under another file's URL. */
export function urlMatchesKey(url: string, key: string) {
  if (!isApprovedMediaUrl(url) || !key || key.includes("..")) {
    return false
  }
  const path = decodeURIComponent(new URL(url).pathname)
  return path === `/${key}` || path.endsWith(`/${key}`)
}

/**
 * Records files that were uploaded through `/admin/uploads` (and therefore
 * converted to WebP) in the media library, with their real dimensions.
 */
export async function registerMedia(scope: MedusaContainer, input: { files: UploadedFile[]; alt: string; actor: string }) {
  const files = scope.resolve(Modules.FILE)
  const service = contentService(scope)
  const rows = []
  for (const file of input.files) {
    if (!urlMatchesKey(file.url, file.id)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Upload the image again from the media library.")
    }
    const buffer = await files.getAsBuffer(file.id).catch(() => null)
    if (!buffer) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "The uploaded image could not be found.")
    }
    const metadata = await sharp(buffer).metadata().catch(() => null)
    if (metadata?.format !== "webp" || !metadata.width || !metadata.height) {
      await files.deleteFiles(file.id).catch(() => undefined)
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Only converted WebP images can be added to the media library.")
    }
    rows.push({
      file_id: file.id,
      url: file.url,
      filename: file.id.split("/").pop() ?? file.id,
      alt: input.alt,
      width: metadata.width,
      height: metadata.pageHeight ?? metadata.height,
      size: buffer.length,
      mime_type: "image/webp",
      created_by: input.actor,
    })
  }
  return service.createFloristMediaAssets(rows)
}

/** Lists the content that still shows an image: current drafts, published pages and site settings. */
export async function mediaReferences(scope: MedusaContainer, url: string) {
  const service = contentService(scope)
  const pages = await service.listFloristPages({}, { take: 1000 })
  const ids = pages.flatMap((page) => [page.draft_id, page.published_id]).filter((id): id is string => Boolean(id))
  const revisions = ids.length ? await service.listFloristPageRevisions({ id: [...new Set(ids)] }, { take: ids.length }) : []
  const handles = new Set<string>()
  for (const revision of revisions) {
    if (JSON.stringify(revision.document).includes(url)) {
      const page = pages.find((item) => item.id === revision.page_id)
      if (page) handles.add(page.handle)
    }
  }
  const [settings] = await service.listFloristSiteSettings({ key: SITE_SETTINGS_KEY })
  if (settings && JSON.stringify(settings.value).includes(url)) {
    handles.add("site settings")
  }
  return [...handles].sort()
}

export async function deleteMedia(scope: MedusaContainer, id: string) {
  const service = contentService(scope)
  const asset = await service.retrieveFloristMediaAsset(id)
  const references = await mediaReferences(scope, asset.url)
  if (references.length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED,
      `This image is still used on: ${references.join(", ")}. Replace it there first.`)
  }
  await service.deleteFloristMediaAssets(asset.id)
  await scope.resolve(Modules.FILE).deleteFiles(asset.file_id)
  return asset
}
