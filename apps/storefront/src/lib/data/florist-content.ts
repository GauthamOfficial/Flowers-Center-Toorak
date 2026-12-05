import "server-only"
import { sdk } from "@lib/config"

export type ContentLink = { label: string; path: string }
export type ContentImage = { url: string; alt: string }
export type ContentBlock =
  | { type: "hero"; title: string; body?: string; image?: ContentImage; link?: ContentLink }
  | { type: "text"; title: string; body: string; image?: ContentImage; link?: ContentLink }
  | { type: "links"; title: string; links: ContentLink[] }
  | { type: "announcement"; body: string; link?: ContentLink }
  | {
      type: "products"
      title: string
      body?: string
      collection_handle?: string
      product_handles?: string[]
      limit: number
      link?: ContentLink
    }
  | { type: "tiles"; title: string; tiles: { title: string; image: ContentImage; link: ContentLink }[] }
  | { type: "cards"; title: string; cards: { title: string; body: string; image?: ContentImage; link?: ContentLink }[] }

export type PublishedContent = {
  handle: string
  published_at: string
  document: {
    title: string
    description: string
    kind: "page" | "service" | "article" | "policy" | "home"
    indexable: boolean
    blocks: ContentBlock[]
  }
}
type ContentListItem = Omit<PublishedContent, "document"> & Omit<PublishedContent["document"], "blocks">

export type SocialNetwork = "instagram" | "facebook" | "tiktok" | "pinterest" | "youtube" | "linkedin"
export type SiteSettings = {
  announcement: { enabled: boolean; text: string; link?: ContentLink }
  contact: { phone: string; email: string; address: string; map_url: string }
  hours: { label: string; value: string }[]
  social: { network: SocialNetwork; url: string }[]
  header_links: ContentLink[]
  footer_columns: { title: string; links: ContentLink[] }[]
  footer_note: string
}

export const emptySiteSettings: SiteSettings = {
  announcement: { enabled: false, text: "" },
  contact: { phone: "", email: "", address: "", map_url: "" },
  hours: [],
  social: [],
  header_links: [],
  footer_columns: [],
  footer_note: "",
}

export const getPublishedContent = async (handle: string) =>
  sdk.client.fetch<{ page: PublishedContent }>(`/store/florist/content/${encodeURIComponent(handle)}`, {
    method: "GET", next: { revalidate: 45 },
  }).then(({ page }) => page).catch(() => null)

export const getPublishedPages = async () =>
  sdk.client.fetch<{ items: ContentListItem[] }>("/store/florist/content", {
    method: "GET", next: { revalidate: 45 },
  }).then(({ items }) => items).catch(() => [])

/** Store-wide settings edited in Admin. Falls back to empty settings so the layout still renders. */
export const getSiteSettings = async () =>
  sdk.client.fetch<{ settings: SiteSettings }>("/store/florist/settings", {
    method: "GET", next: { revalidate: 60 },
  }).then(({ settings }) => settings).catch(() => emptySiteSettings)
