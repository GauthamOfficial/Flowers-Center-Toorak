import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Star } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { adminRequest } from "../../lib/requests"

type Review = { id: string; title: string; body: string; rating: number; status: string; product_id: string }
const endpoint = "/admin/florist/reviews"

const FloristReviews = () => {
  const [status, setStatus] = useState("pending")
  const list = useQuery({
    queryKey: ["florist-reviews", status],
    queryFn: () => adminRequest<{ reviews: Review[]; count: number }>(`${endpoint}?status=${status}`),
    retry: false,
  })
  const change = useMutation({
    mutationFn: (body: { id: string; status: string }) => adminRequest(endpoint, body),
    onSuccess: () => { void list.refetch() },
  })
  return (
    <Container className="space-y-4">
      <Heading level="h1">Product reviews</Heading>
      <label>Status <select className="min-h-8 border border-ui-border-base px-2" value={status}
        onChange={(event) => setStatus(event.target.value)}>
        <option value="pending">Pending</option><option value="published">Published</option><option value="rejected">Rejected</option>
      </select></label>
      {list.error && <Text role="alert">{list.error.message}</Text>}
      {change.error && <Text role="alert">{change.error.message}</Text>}
      {list.isPending && <Text>Loading reviews…</Text>}
      {list.data?.count === 0 && <Text>No reviews in this state.</Text>}
      {list.data?.reviews.map((review) => (
        <article key={review.id} className="space-y-2 border-t border-ui-border-base py-4">
          <Heading level="h2">{review.title}</Heading>
          <Text>{review.rating} out of 5 · Verified purchase</Text>
          <Text className="whitespace-pre-line">{review.body}</Text>
          <div className="flex gap-2">
            {review.status !== "published" && <Button variant="secondary" disabled={change.isPending}
              onClick={() => change.mutate({ id: review.id, status: "published" })}>Publish</Button>}
            {review.status !== "rejected" && <Button variant="secondary" disabled={change.isPending}
              onClick={() => change.mutate({ id: review.id, status: "rejected" })}>Reject</Button>}
          </div>
        </article>
      ))}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Product reviews", icon: Star })
export default FloristReviews
