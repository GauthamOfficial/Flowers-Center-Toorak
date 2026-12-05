import type { Metadata } from "next"
import { notFound } from "next/navigation"
import NewsletterLinkForm from "@modules/content/newsletter-link-form"

export const metadata: Metadata = {
  title: "Newsletter preferences",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function NewsletterLink({ params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  if (action !== "confirm" && action !== "unsubscribe") notFound()

  return (
    <section className="content-container max-w-xl space-y-5 py-16">
      <h1 className="florist-heading">Newsletter preferences</h1>
      <NewsletterLinkForm action={action} />
    </section>
  )
}
