import type { Metadata } from "next"
import { getPublishedPages } from "@lib/data/florist-content"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = { title: "Journal" }
export const revalidate = 45

export default async function Journal() {
  const pages = (await getPublishedPages()).filter((page) => page.kind === "article")
  return (
    <section className="content-container py-14">
      <h1 className="florist-heading mb-8">Journal</h1>
      {pages.length ? (
        <ul className="grid gap-6 md:grid-cols-2">
          {pages.map((page) => (
            <li key={page.handle} className="space-y-2 border-t border-[var(--florist-border)] py-5">
              <h2 className="text-2xl"><LocalizedClientLink className="underline underline-offset-4" href={`/pages/${page.handle}`}>{page.title}</LocalizedClientLink></h2>
              <p>{page.description}</p>
            </li>
          ))}
        </ul>
      ) : <p>There are no published articles yet.</p>}
    </section>
  )
}
