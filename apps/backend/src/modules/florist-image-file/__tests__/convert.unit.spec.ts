import sharp from "sharp"
import { classifyUpload, convertToWebp, decodeContent, webpName } from "../convert"
import FloristImageFileService from "../service"

const photo = (width: number, height: number, format: "png" | "jpeg" = "png") =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 90 } } })[format]().toBuffer()

describe("florist image conversion", () => {
  it("classifies uploads by type and name", () => {
    expect(classifyUpload("rose.jpg", "image/jpeg")).toBe("image")
    expect(classifyUpload("rose.HEIC", "application/octet-stream")).toBe("image")
    expect(classifyUpload("products.csv", "text/csv")).toBe("document")
    expect(() => classifyUpload("logo.svg", "image/svg+xml")).toThrow("SVG")
    expect(() => classifyUpload("logo.png", "image/svg+xml")).toThrow("SVG")
    expect(() => classifyUpload("notes.pdf", "application/pdf")).toThrow("not accepted")
    expect(() => classifyUpload("script.csv", "application/javascript")).toThrow("not accepted")
  })

  it("names converted files safely", () => {
    expect(webpName("Red Roses (1).JPG")).toBe("Red-Roses-1.webp")
    expect(webpName("../../etc/passwd.png")).toBe("passwd.webp")
    expect(webpName("....png")).toBe("image.webp")
  })

  it("decodes base64 and binary string content", async () => {
    const png = await photo(4, 4)
    expect(decodeContent(png.toString("base64")).equals(png)).toBe(true)
    expect(decodeContent(png.toString("binary")).equals(png)).toBe(true)
  })

  it("converts, shrinks and strips metadata", async () => {
    const input = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "#f0a" } })
      .jpeg().withMetadata({ exif: { IFD0: { Copyright: "secret" } } }).toBuffer()
    const result = await convertToWebp(input, "Bouquet.jpeg", { max_dimension: 1200, quality: 80, max_bytes: 5_000_000 })
    const meta = await sharp(result.buffer).metadata()
    expect(result).toMatchObject({ filename: "Bouquet.webp", mimeType: "image/webp", width: 1200, height: 600 })
    expect(meta.format).toBe("webp")
    expect(meta.exif).toBeUndefined()
  })

  it("never enlarges small images", async () => {
    const result = await convertToWebp(await photo(320, 200, "jpeg"), "small.jpg")
    expect([result.width, result.height]).toEqual([320, 200])
  })

  it("rejects disguised, oversized and broken files", async () => {
    const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'/>")
    await expect(convertToWebp(svg, "fake.png")).rejects.toThrow("not a supported image")
    await expect(convertToWebp(Buffer.from("hello"), "fake.jpg")).rejects.toThrow("not a supported image")
    await expect(convertToWebp(await photo(10, 10), "big.png", { max_dimension: 100, quality: 80, max_bytes: 10 }))
      .rejects.toThrow("MB or smaller")
    const png = await photo(400, 400)
    await expect(convertToWebp(png.subarray(0, 200), "cut.png")).rejects.toThrow()
  })
})

describe("florist image file provider", () => {
  const stored: { filename: string; mimeType: string; content: string }[] = []
  const service = new FloristImageFileService({}, { storage: "local", storage_options: {} })
  Object.assign(service, {
    inner_: {
      upload: async (file: { filename: string; mimeType: string; content: string }) => {
        stored.push(file)
        return { url: `http://files/${file.filename}`, key: file.filename }
      },
      getPresignedUploadUrl: async () => ({ url: "http://files/presigned", key: "products.csv" }),
    },
  })

  beforeEach(() => stored.splice(0))

  it("stores images as WebP and passes CSV files through", async () => {
    const png = await photo(50, 50)
    const image = await service.upload({ filename: "lily.png", mimeType: "image/png", content: png.toString("base64"), access: "public" })
    expect(image.url).toBe("http://files/lily.webp")
    expect(stored[0].mimeType).toBe("image/webp")
    expect((await sharp(Buffer.from(stored[0].content, "base64")).metadata()).format).toBe("webp")

    await service.upload({ filename: "products.csv", mimeType: "text/csv", content: "a,b", access: "private" })
    expect(stored[1]).toMatchObject({ filename: "products.csv", content: "a,b" })
  })

  it("keeps direct uploads to documents only", async () => {
    await expect(service.getPresignedUploadUrl({ filename: "rose.jpg", mimeType: "image/jpeg" }))
      .rejects.toThrow("Admin upload form")
    await expect(service.getPresignedUploadUrl({ filename: "products.csv", mimeType: "text/csv" }))
      .resolves.toMatchObject({ key: "products.csv" })
  })
})
