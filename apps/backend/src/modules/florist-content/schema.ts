import { z } from "@medusajs/framework/zod"
import { isApprovedMediaUrl } from "./media-url"

const safePath = z.string().max(240).regex(/^\/(?![\/\\])[a-z0-9/_.?=&# +\-]*$/i)
const link = z.strictObject({ label: z.string().trim().min(1).max(60), path: safePath })
export const mediaUrl = z.string().max(800).refine((url) => isApprovedMediaUrl(url),
  "Choose an image from the media library.")
const image = z.strictObject({
  url: mediaUrl,
  alt: z.string().trim().min(1).max(200),
})
const title = z.string().trim().min(1).max(120)
const body = z.string().trim().min(1).max(6000)
const handle = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120)
export const contentHandle = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80)

const products = z.strictObject({
  type: z.literal("products"),
  title,
  body: z.string().trim().max(400).optional(),
  // Either a collection, or products picked by handle in display order.
  collection_handle: handle.optional(),
  product_handles: z.array(handle).max(12).optional(),
  limit: z.number().int().min(1).max(12),
  link: link.optional(),
}).refine((block) => Boolean(block.collection_handle) !== Boolean(block.product_handles?.length),
  "Choose a collection or a list of products.")
const tiles = z.strictObject({
  type: z.literal("tiles"),
  title,
  tiles: z.array(z.strictObject({ title: z.string().trim().min(1).max(60), image, link })).min(1).max(8),
})
const cards = z.strictObject({
  type: z.literal("cards"),
  title,
  cards: z.array(z.strictObject({
    title: z.string().trim().min(1).max(80),
    body: z.string().trim().min(1).max(400),
    image: image.optional(),
    link: link.optional(),
  })).min(1).max(6),
})

export const contentBlock = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("hero"), title, body: body.optional(), image: image.optional(), link: link.optional() }),
  z.strictObject({ type: z.literal("text"), title, body, image: image.optional(), link: link.optional() }),
  z.strictObject({ type: z.literal("links"), title, links: z.array(link).min(1).max(12) }),
  z.strictObject({ type: z.literal("announcement"), body: z.string().trim().min(1).max(180), link: link.optional() }),
  products,
  tiles,
  cards,
])
export const contentDocument = z.strictObject({
  title,
  description: z.string().trim().max(220),
  kind: z.enum(["page", "service", "article", "policy", "home"]),
  indexable: z.boolean(),
  blocks: z.array(contentBlock).min(1).max(20),
})
export const contentMutation = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("save"), expected: z.string().max(80).nullable(), document: contentDocument }),
  z.strictObject({ action: z.literal("publish"), revision: z.string().min(1).max(80) }),
  z.strictObject({ action: z.literal("unpublish") }),
])
export type ContentDocument = z.infer<typeof contentDocument>
export type ContentMutation = z.infer<typeof contentMutation>

const optionalText = (max: number) => z.string().trim().max(max)
export const socialNetworks = ["instagram", "facebook", "tiktok", "pinterest", "youtube", "linkedin"] as const
export const siteSettings = z.strictObject({
  announcement: z.strictObject({
    enabled: z.boolean(),
    text: optionalText(180),
    link: link.optional(),
  }).refine((value) => !value.enabled || value.text.length > 0, "Enter the announcement text."),
  contact: z.strictObject({
    phone: optionalText(40),
    email: z.union([z.literal(""), z.email().max(120)]),
    address: optionalText(240),
    map_url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(400)]),
  }),
  hours: z.array(z.strictObject({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(80) })).max(10),
  social: z.array(z.strictObject({
    network: z.enum(socialNetworks),
    url: z.url({ protocol: /^https$/ }).max(400),
  })).max(8),
  header_links: z.array(link).max(8),
  footer_columns: z.array(z.strictObject({
    title: z.string().trim().min(1).max(40),
    links: z.array(link).min(1).max(10),
  })).max(4),
  footer_note: optionalText(300),
})
export type SiteSettings = z.infer<typeof siteSettings>

export const defaultSiteSettings: SiteSettings = {
  announcement: { enabled: false, text: "" },
  contact: { phone: "", email: "", address: "", map_url: "" },
  hours: [],
  social: [],
  header_links: [],
  footer_columns: [],
  footer_note: "",
}
