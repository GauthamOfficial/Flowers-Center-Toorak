"use client"

import { useActionState } from "react"
import { submitFloristReview } from "@lib/data/florist-reviews"

export default function ReviewPurchase({
  orderId, itemId, product,
}: { orderId: string; itemId: string; product: string }) {
  const [state, action, pending] = useActionState(submitFloristReview.bind(null, orderId, itemId), {})
  const field = "min-h-11 border border-[var(--florist-border)] bg-[var(--florist-porcelain)] p-2"
  return (
    <details className="border-t border-[var(--florist-border)] py-4">
      <summary className="cursor-pointer">Review {product}</summary>
      {state.success ? <p role="status" className="py-3">{state.message}</p> : (
        <form action={action} className="grid max-w-md gap-3 pt-4">
          <label className="grid gap-1">Rating
            <select name="rating" className={field} required defaultValue="">
              <option value="">Choose a rating</option>
              {[5, 4, 3, 2, 1].map((rating) => <option value={rating} key={rating}>{rating} out of 5</option>)}
            </select>
          </label>
          <label className="grid gap-1">Title<input name="title" className={field} required maxLength={100} /></label>
          <label className="grid gap-1">Review<textarea name="body" className={field} rows={4} required minLength={10} maxLength={2000} /></label>
          {state.message && <p role="alert" className="text-red-800">{state.message}</p>}
          <button className="florist-action justify-self-start" disabled={pending}>{pending ? "Submitting…" : "Submit review"}</button>
        </form>
      )}
    </details>
  )
}
