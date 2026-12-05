import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Envelope } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { adminRequest } from "../../lib/requests"

type Enquiry = {
  id: string; name: string; email: string; phone?: string; event_date?: string
  message: string; service_handle: string; status: string
}
const endpoint = "/admin/florist/enquiries"
const statuses = { new: "New", in_progress: "In progress", resolved: "Resolved", spam: "Spam" }

const FloristEnquiries = () => {
  const [status, setStatus] = useState("")
  const [offset, setOffset] = useState(0)
  const inbox = useQuery({
    queryKey: ["florist-enquiries", status, offset],
    queryFn: () => adminRequest<{ enquiries: Enquiry[]; count: number }>(`${endpoint}?status=${status}&offset=${offset}`),
    retry: false,
  })
  const change = useMutation({
    mutationFn: (body: { id: string; status: string }) => adminRequest(endpoint, body),
    onSuccess: () => { void inbox.refetch() },
  })
  return (
    <Container className="space-y-4">
      <Heading level="h1">Service enquiries</Heading>
      <label>Status <select className="min-h-8 border border-ui-border-base px-2" value={status}
        onChange={(event) => { setStatus(event.target.value); setOffset(0) }}>
        <option value="">All</option>
        {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {inbox.error && <Text role="alert">{inbox.error.message}</Text>}
      {change.error && <Text role="alert">{change.error.message}</Text>}
      {inbox.isPending && <Text role="status">Loading enquiries…</Text>}
      {inbox.data?.count === 0 && <Text>No enquiries match this filter.</Text>}
      {inbox.data?.enquiries.map((item) => (
        <article key={item.id} className="space-y-2 border-t border-ui-border-base py-4">
          <Heading level="h2">{item.name}</Heading>
          <Text>{item.service_handle}{item.event_date ? ` · ${item.event_date}` : ""}</Text>
          <Text>{item.email}{item.phone ? ` · ${item.phone}` : ""}</Text>
          <Text className="whitespace-pre-line">{item.message}</Text>
          <label>Status <select className="min-h-8 border border-ui-border-base px-2" value={item.status}
            disabled={change.isPending} onChange={(event) => change.mutate({ id: item.id, status: event.target.value })}>
            {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </article>
      ))}
      <div className="flex gap-2">
        <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(offset - 30)}>Previous</Button>
        <Button variant="secondary" disabled={offset + 30 >= (inbox.data?.count ?? 0)} onClick={() => setOffset(offset + 30)}>Next</Button>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Service enquiries", icon: Envelope })
export default FloristEnquiries
