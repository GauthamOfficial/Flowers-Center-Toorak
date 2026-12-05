import type { FileTypes, Logger } from "@medusajs/framework/types"
import { AbstractFileProviderService, MedusaError } from "@medusajs/framework/utils"
import { LocalFileService } from "@medusajs/medusa/file-local"
import s3Provider from "@medusajs/medusa/file-s3"
import { classifyUpload, convertToWebp, decodeContent, defaultImageOptions, type ImageOptions } from "./convert"

export type FloristImageFileOptions = Partial<ImageOptions> & {
  /** Where converted files are stored. Local storage is for development only. */
  storage: "local" | "s3"
  /** Options passed unchanged to the official local or S3 file provider. */
  storage_options: Record<string, unknown>
}

type Inner = AbstractFileProviderService & {
  getPresignedUploadUrl?: (fileData: FileTypes.ProviderGetPresignedUploadUrlDTO) => Promise<FileTypes.ProviderFileResultDTO>
}

/**
 * File provider used for every Medusa upload, including native product media.
 * Images are validated by content and stored as WebP; CSV files for product
 * imports and exports pass through. Storage is delegated to the official
 * local or S3 provider, so URLs and deletion behave exactly as they do natively.
 */
export default class FloristImageFileService extends AbstractFileProviderService {
  static identifier = "florist-image"

  protected readonly inner_: Inner
  protected readonly image_: ImageOptions
  protected readonly logger_?: Logger

  constructor(dependencies: { logger?: Logger }, options: FloristImageFileOptions) {
    super()
    this.logger_ = dependencies.logger
    this.image_ = {
      max_dimension: options.max_dimension ?? defaultImageOptions.max_dimension,
      quality: options.quality ?? defaultImageOptions.quality,
      max_bytes: options.max_bytes ?? defaultImageOptions.max_bytes,
    }
    if (options.storage === "s3") {
      const S3FileService = s3Provider.services[0] as unknown as new (deps: object, opts: object) => Inner
      this.inner_ = new S3FileService(dependencies, options.storage_options)
    } else {
      this.inner_ = new LocalFileService(dependencies, options.storage_options) as Inner
    }
  }

  static validateOptions(options: Record<string, unknown>) {
    if (options.storage !== "local" && options.storage !== "s3") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Set the florist image storage to local or s3.")
    }
  }

  async upload(file: FileTypes.ProviderUploadFileDTO): Promise<FileTypes.ProviderFileResultDTO> {
    if (classifyUpload(file.filename, file.mimeType) === "document") {
      return this.inner_.upload(file)
    }
    const image = await convertToWebp(decodeContent(file.content), file.filename, this.image_)
    this.logger_?.debug?.(`Converted ${file.filename} to WebP (${image.width}x${image.height}, ${image.size} bytes).`)
    return this.inner_.upload({
      ...file,
      filename: image.filename,
      mimeType: image.mimeType,
      content: image.buffer.toString("base64"),
    })
  }

  async getUploadStream(fileData: FileTypes.ProviderUploadStreamDTO) {
    // Streams cannot be converted before storage, so they are limited to documents.
    if (classifyUpload(fileData.filename, fileData.mimeType) !== "document") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Upload images through the Admin upload form.")
    }
    return this.inner_.getUploadStream(fileData)
  }

  async getPresignedUploadUrl(fileData: FileTypes.ProviderGetPresignedUploadUrlDTO) {
    // Direct uploads would bypass conversion, so they are limited to documents.
    if (classifyUpload(fileData.filename, fileData.mimeType) !== "document") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Upload images through the Admin upload form.")
    }
    if (!this.inner_.getPresignedUploadUrl) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Direct uploads are not available for this storage.")
    }
    return this.inner_.getPresignedUploadUrl(fileData)
  }

  async delete(files: FileTypes.ProviderDeleteFileDTO | FileTypes.ProviderDeleteFileDTO[]) {
    return this.inner_.delete(files)
  }

  async getPresignedDownloadUrl(file: FileTypes.ProviderGetFileDTO) {
    return this.inner_.getPresignedDownloadUrl(file)
  }

  async getDownloadStream(file: FileTypes.ProviderGetFileDTO) {
    return this.inner_.getDownloadStream(file)
  }

  async getAsBuffer(file: FileTypes.ProviderGetFileDTO) {
    return this.inner_.getAsBuffer(file)
  }
}
