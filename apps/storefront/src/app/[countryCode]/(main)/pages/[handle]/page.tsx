import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getPublishedContent } from "@lib/data/florist-content"
import { redirectOrNotFound } from "@lib/data/florist-redirects"
import { getSiteOrigin } from "@lib/util/site"
import { ContentBlocks } from "@modules/content/blocks"
import EnquiryForm from "@modules/content/enquiry-form"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type Props = { params: Promise<{ countryCode: string; handle: string }> }
export const revalidate = 45

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { countryCode, handle } = await params
  const [page, site] = await Promise.all([getPublishedContent(handle), getSiteOrigin()])
  if (handle === "home") {
    notFound()
  }
  if (!page) {
    return redirectOrNotFound(countryCode, `/pages/${handle}`)
  }
  return {
    title: page.document.title,
    description: page.document.description,
    alternates: { canonical: `${site}/${countryCode}/pages/${handle}` },
    robots: page.document.indexable ? undefined : { index: false, follow: false },
    openGraph: { type: page.document.kind === "article" ? "article" : "website" },
  }
}

export default async function FloristPage({ params }: Props) {
  const { countryCode, handle } = await params
  const page = await getPublishedContent(handle)
  if (handle === "home") {
    notFound()
  }
  if (!page) {
    return redirectOrNotFound(countryCode, `/pages/${handle}`)
  }

  return (
    <article>
      <header className="content-container border-b border-[var(--florist-border)] py-12">
        <nav aria-label="Breadcrumb" className="mb-5 text-sm">
          <LocalizedClientLink href="/" className="underline">Home</LocalizedClientLink>
        </nav>
        <h1 className="florist-heading">{page.document.title}</h1>
        {page.document.description && <p className="florist-intro mt-4">{page.document.description}</p>}
      </header>
      <ContentBlocks blocks={page.document.blocks} countryCode={countryCode} />
      {page.document.kind === "service" && <EnquiryForm handle={handle} />}
    </article>
  )
}
