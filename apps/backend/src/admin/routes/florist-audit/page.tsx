import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DocumentText } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { adminRequest } from "../../lib/requests"

type AuditEvent = {
  id: string; actor_id: string; action: string; entity: string; entity_id: string
  reason: string | null; changes: Record<string, { before: unknown; after: unknown }> | null; created_at: string
}
type Page = { events: AuditEvent[]; count: number; offset: number; limit: number }

const entities = [
  ["", "All records"],
  ["florist_service_rule", "Service rules"],
  ["florist_date_override", "Date overrides"],
  ["florist_reservation", "Bookings"],
  ["florist_page", "Content"],
  ["florist_redirect", "Redirects"],
  ["florist_review", "Reviews"],
  ["florist_enquiry", "Enquiries"],
  ["product", "Product profiles"],
] as const

const when = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", dateStyle: "medium", timeStyle: "short" })
const show = (value: unknown) => value === null || value === undefined ? "empty"
  : typeof value === "object" ? JSON.stringify(value) : String(value)

const FloristAudit = () => {
  const [entity, setEntity] = useState("")
  const [offset, setOffset] = useState(0)
  const log = useQuery({
    queryKey: ["florist-audit", entity, offset],
    queryFn: () => adminRequest<Page>(`/admin/florist/audit?${new URLSearchParams({
      ...(entity && { entity }), offset: String(offset),
    })}`),
    retry: false,
  })
  const data = log.data
  return (
    <Container className="space-y-5">
      <Heading level="h1">Florist audit log</Heading>
      <Text size="small">
        Who changed delivery rules, bookings, content, redirects, reviews, enquiries and product profiles. Native prices,
        refunds and staff accounts keep their own Medusa records.
      </Text>
      <label className="grid max-w-xs gap-1">
        Show
        <select className="min-h-8 border border-ui-border-base bg-ui-bg-field px-2" value={entity}
          onChange={(event) => { setEntity(event.target.value); setOffset(0) }}>
          {entities.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {log.error && <Text role="alert">{log.error.message}</Text>}
      {log.isPending && <Text role="status">Loading the audit log…</Text>}
      {data?.count === 0 && <Text>No changes recorded.</Text>}
      <ul className="divide-y">
        {data?.events.map((event) => (
          <li key={event.id} className="space-y-1 py-3">
            <Text weight="plus">{event.action.replace(/[._]/g, " ")} · {when.format(new Date(event.created_at))}</Text>
            <Text size="small">{event.entity_id} · by {event.actor_id}</Text>
            {event.reason && <Text size="small">Reason: {event.reason}</Text>}
            {event.changes && (
              <ul className="text-sm">
                {Object.entries(event.changes).map(([field, change]) => (
                  <li key={field} className="break-all">{field.replace(/_/g, " ")}: {show(change.before)} → {show(change.after)}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {data && data.count > data.limit && (
        <div className="flex items-center gap-3">
          <Button size="small" variant="secondary" disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - data.limit))}>Newer</Button>
          <Text size="small">{offset + 1}–{Math.min(offset + data.limit, data.count)} of {data.count}</Text>
          <Button size="small" variant="secondary" disabled={offset + data.limit >= data.count}
            onClick={() => setOffset(offset + data.limit)}>Older</Button>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Florist audit log", icon: DocumentText })
export default FloristAudit
