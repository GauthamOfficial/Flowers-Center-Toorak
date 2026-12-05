import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChartPie } from "@medusajs/icons"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { adminRequest } from "../../lib/requests"

type Day = { date: string; booked: number; awaiting: number; preparing: number; ready: number }
type Exception = { id: string; order_id: string | null; date: string; slot: string; state: string }
type Notice = { id: string; kind: string; reference: string; attempts: number; error_category: string | null }
type Summary = {
  days: Day[]
  exceptions: { count: number; items: Exception[] }
  enquiries: number
  reviews: number
  email: { enabled: boolean; queued: number; needs_review: number; items: Notice[] }
}

const FloristOperations = () => {
  const summary = useQuery({
    queryKey: ["florist-operations"],
    queryFn: () => adminRequest<Summary>("/admin/florist/operations"),
    retry: false,
    refetchInterval: 60_000,
  })
  const data = summary.data
  return (
    <Container className="space-y-6">
      <Heading level="h1">Florist operations</Heading>
      {summary.isPending && <Text>Loading the operations summary…</Text>}
      {summary.error && <Text role="alert">{summary.error.message}</Text>}
      {data && <>
        <div className="flex flex-wrap gap-4">
          <Link className="underline" to="/florist-calendar">Delivery calendar</Link>
          <Link className="underline" to="/florist-enquiries">New enquiries ({data.enquiries})</Link>
          <Link className="underline" to="/florist-reviews">Pending reviews ({data.reviews})</Link>
          <Link className="underline" to="/products/create">New product</Link>
          <Link className="underline" to="/florist-reports">Reports</Link>
          <Link className="underline" to="/florist-redirects">Redirects</Link>
          <Link className="underline" to="/florist-media">Media library</Link>
          <Link className="underline" to="/florist-settings">Site settings</Link>
          <Link className="underline" to="/florist-audit">Audit log</Link>
        </div>
        <section aria-labelledby="booking-summary">
          <h2 id="booking-summary" className="text-lg font-semibold">Bookings in Melbourne</h2>
          <div className="overflow-auto">
            <table className="w-full min-w-96 text-left">
              <thead><tr><th scope="col">Date</th><th scope="col">Booked</th>
                <th scope="col">Payment pending</th><th scope="col">Preparing</th><th scope="col">Ready</th></tr></thead>
              <tbody>{data.days.map((day) => (
                <tr className="border-t border-ui-border-base" key={day.date}>
                  <th className="py-2" scope="row">{day.date}</th><td>{day.booked}</td><td>{day.awaiting}</td>
                  <td>{day.preparing}</td><td>{day.ready}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
        <section aria-labelledby="booking-exceptions">
          <h2 id="booking-exceptions" className="text-lg font-semibold">Booking exceptions ({data.exceptions.count})</h2>
          {data.exceptions.count === 0 && <Text>No bookings require review.</Text>}
          <ul className="space-y-2">
            {data.exceptions.items.map((exception) => (
              <li key={exception.id}>
                {exception.date} · {exception.slot} · {exception.state === "exception" ? "Payment review" : "Fulfillment review"} ·{" "}
                {exception.order_id
                  ? <Link className="underline" to={`/orders/${exception.order_id}`}>Open native order</Link>
                  : exception.id}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="email-summary">
          <h2 id="email-summary" className="text-lg font-semibold">Transactional email</h2>
          <Text>{data.email.enabled ? "Sender enabled" : "Sender disabled"} · {data.email.queued} queued · {data.email.needs_review} to review</Text>
          <ul className="space-y-2">
            {data.email.items.map((notice) => (
              <li key={notice.id}>{notice.kind.replaceAll("_", " ")} · {notice.reference} · {notice.attempts}
                {" "}attempts{notice.error_category && ` · ${notice.error_category.replaceAll("_", " ")}`}</li>
            ))}
          </ul>
        </section>
      </>}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Florist operations", icon: ChartPie })
export default FloristOperations
