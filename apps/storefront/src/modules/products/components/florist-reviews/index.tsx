import { sdk } from "@lib/config"

type Review = { rating: number; title: string; body: string; created_at: string }

export default async function FloristReviews({ productId }: { productId: string }) {
  const results = await sdk.client.fetch<{ count: number; rating: number | null; reviews: Review[] }>(
    `/store/florist/reviews/${encodeURIComponent(productId)}`,
    { method: "GET", next: { revalidate: 45 } }
  ).catch(() => null)
  if (!results?.count) {
    return null
  }
  return (
    <section className="content-container py-12">
      <h2 className="florist-heading">Customer reviews</h2>
      <p className="mt-3">{results.rating} out of 5 · {results.count} verified {results.count === 1 ? "review" : "reviews"}</p>
      <ul className="mt-6 grid gap-5 md:grid-cols-2">
        {results.reviews.map((review, index) => (
          <li key={index} className="space-y-2 border-t border-[var(--florist-border)] py-5">
            <h3 className="text-xl">{review.title}</h3>
            <p className="text-sm">{review.rating} out of 5 · Verified purchase</p>
            <p className="whitespace-pre-line">{review.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
