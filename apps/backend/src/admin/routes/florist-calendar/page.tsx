import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Calendar } from "@medusajs/icons"
import { Button, Container, Heading, Input, Label, Text } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import type { RuleInput } from "../../../modules/florist-fulfillment/rules"
import type { DeliveryDetails } from "../../../modules/florist-fulfillment/delivery-details"
import { adminRequest, listField, stringField } from "../../lib/requests"
import { Preparation } from "./preparation"
import { Reschedule } from "./reschedule"
import { HandoffForms, HandoffSummary, type DeliveryProof, type Handoff } from "./handoff"

type Rule = RuleInput & { id: string }
type Reservation = {
  id: string; order_id?: string; state: string; operation?: string
  slot: string; date: string; gift_message?: string; anonymous_gift: boolean
  delivery_details?: DeliveryDetails | null
  schedule_history?: ScheduleChange[] | null
  quote?: { method?: string } | null
  handoff?: Handoff | null
  delivery_proof?: DeliveryProof | null
}
type ScheduleChange = { from: { date: string; slot: string }; to: { date: string; slot: string }; at: string; reason: string }
type CalendarResponse = { date: string; rules: Rule[]; reservations: Reservation[] }
type Option = { id: string; name: string }
type Preview = { result: { available: boolean; name?: string; fee_cents?: number; slots?: string[]; reason?: string }; uses_draft: boolean }
const endpoint = "/admin/florist/fulfillment"
const field = "min-h-8 w-full border border-ui-border-base bg-ui-bg-field px-2"

const RuleForm = ({ rule, locations, shipping, save, busy, date }: {
  rule?: Rule; locations: Option[]; shipping: Option[]
  save: (body: object) => void; busy: boolean; date: string
}) => {
  const preview = useMutation({
    mutationFn: (body: object) => adminRequest<Preview>(endpoint, body),
  })
  const numbers = [
    ["horizon_days", "Booking horizon (days)", 14],
    ["lead_minutes", "Preparation lead time (minutes)", 60],
    ["capacity", "Daily capacity", 10],
    ["slot_capacity", "Capacity per time", 2],
    ["priority", "Priority", 0],
    ["fee_cents", "Base fee (AUD cents)", 0],
    ["minimum_cents", "Minimum basket (AUD cents)", 0],
  ] as const
  const toRule = (form: FormData) => ({
      name: stringField(form, "name"), method: stringField(form, "method"),
      location_id: stringField(form, "location_id"), shipping_option_id: stringField(form, "shipping_option_id"),
      enabled: form.has("enabled"), postcodes: listField(form, "postcodes"), suburbs: listField(form, "suburbs"),
      weekdays: listField(form, "weekdays").map(Number), slots: listField(form, "slots"),
      cutoff: stringField(form, "cutoff"),
      ...Object.fromEntries(numbers.map(([key]) => [key, Number(stringField(form, key))])),
      free_from_cents: stringField(form, "free_from_cents") ? Number(stringField(form, "free_from_cents")) : null,
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save({ action: "rule", id: rule?.id, rule: toRule(new FormData(event.currentTarget)) })
  }
  const previewRule = (element: HTMLFormElement | null) => {
    if (!element?.reportValidity()) return
    const form = new FormData(element)
    const draft = toRule(form)
    preview.mutate({
      action: "preview", id: rule?.id, rule: draft,
      request: {
        method: draft.method, date, postcode: stringField(form, "preview_postcode") || undefined,
        suburb: stringField(form, "preview_suburb") || undefined,
      },
      subtotal_cents: Number(stringField(form, "preview_subtotal")),
    })
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label>Rule name<Input name="name" defaultValue={rule?.name} required /></label>
      <label>Method<select name="method" className={field} defaultValue={rule?.method}>
        <option value="delivery">Local delivery</option><option value="pickup">Pickup</option>
      </select></label>
      <label>Stock location<select className={field} name="location_id" defaultValue={rule?.location_id ?? ""} required>
        <option value="">Choose location</option>
        {locations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Medusa shipping option<select className={field} name="shipping_option_id" defaultValue={rule?.shipping_option_id ?? ""} required>
        <option value="">Choose option</option>
        {shipping.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Delivery postcodes<Input name="postcodes" defaultValue={rule?.postcodes.join(", ")} placeholder="3142, 3141" /></label>
      <label>Exact suburbs (optional)<Input name="suburbs" defaultValue={rule?.suburbs.join(", ")} /></label>
      <label>Weekdays (0 Sunday to 6 Saturday)<Input name="weekdays" defaultValue={rule?.weekdays.join(", ") ?? "1, 2, 3, 4, 5"} required /></label>
      <label>Times (Melbourne, HH:MM)<Input name="slots" defaultValue={rule?.slots.join(", ")} placeholder="10:00, 14:00" required /></label>
      <label>Same-day cutoff<Input type="time" name="cutoff" defaultValue={rule?.cutoff} required /></label>
      {numbers.map(([name, label, fallback]) => (
        <label key={name}>{label}<Input name={name} type="number" min={0} defaultValue={rule?.[name] ?? fallback} required /></label>
      ))}
      <label>Waive base fee from (AUD cents)<Input type="number" min={0} name="free_from_cents" defaultValue={rule?.free_from_cents ?? ""} /></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={rule?.enabled} /> Enable rule</label>
      <fieldset className="grid gap-3 border-t border-ui-border-base pt-3 sm:col-span-2 sm:grid-cols-2">
        <legend>Quote preview for {date}</legend>
        <label>Test postcode<Input name="preview_postcode" inputMode="numeric" maxLength={4} /></label>
        <label>Test suburb<Input name="preview_suburb" /></label>
        <label>Discounted merchandise before tax (AUD cents)<Input type="number" min={0} name="preview_subtotal" defaultValue={0} /></label>
        <div className="self-end">
          <Button type="button" variant="secondary" isLoading={preview.isPending}
            onClick={(event) => previewRule(event.currentTarget.form)}>Preview as enabled</Button>
        </div>
        {preview.error && <Text className="sm:col-span-2" role="alert">{preview.error.message}</Text>}
        {preview.data && (
          <Text className="sm:col-span-2" role="status">
            {preview.data.result.available
              ? `${preview.data.uses_draft ? "Draft rule" : preview.data.result.name} · ${new Intl.NumberFormat("en-AU", {
                  style: "currency", currency: "AUD",
                }).format((preview.data.result.fee_cents ?? 0) / 100)} · ${preview.data.result.slots?.join(", ")}`
              : `Unavailable · ${preview.data.result.reason?.toLowerCase().replaceAll("_", " ")}`}
          </Text>
        )}
      </fieldset>
      <div className="sm:col-span-2"><Button type="submit" isLoading={busy}>Save fulfillment rule</Button></div>
    </form>
  )
}

const FloristCalendar = () => {
  const [date, setDate] = useState("")
  const [ruleId, setRuleId] = useState("")
  const calendar = useQuery({
    queryKey: ["florist-calendar", date],
    queryFn: () => adminRequest<CalendarResponse>(date ? `${endpoint}?date=${date}` : endpoint),
    retry: false,
  })
  const native = useQuery({
    queryKey: ["florist-native-fulfillment"],
    queryFn: async () => {
      const [locations, shipping] = await Promise.all([
        adminRequest<{ stock_locations: Option[] }>("/admin/stock-locations?limit=100&fields=id,name"),
        adminRequest<{ shipping_options: Option[] }>("/admin/shipping-options?limit=100&fields=id,name"),
      ])
      return { locations: locations.stock_locations, shipping: shipping.shipping_options }
    },
    enabled: Boolean(calendar.data),
  })
  const save = useMutation({
    mutationFn: (body: object) => adminRequest(endpoint, body),
    onSuccess: () => { void calendar.refetch() },
  })
  const current = calendar.data
  const selectedDate = date || current?.date || ""
  const updateOverride = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const capacity = stringField(form, "capacity")
    const slots = listField(form, "slots")
    save.mutate({ action: "override", override: {
      rule_id: stringField(form, "rule_id"), date: selectedDate,
      closed: form.has("closed"), slots: slots.length ? slots : null,
      capacity: capacity ? Number(capacity) : null, cutoff: stringField(form, "cutoff") || null,
      surcharge_cents: Number(stringField(form, "surcharge_cents")),
    } })
  }

  return (
    <Container className="space-y-5">
      <Heading level="h1">Florist calendar</Heading>
      <div className="flex items-center gap-3">
        <Label htmlFor="day">Melbourne date</Label>
        <Input id="day" type="date" value={selectedDate} onChange={(event) => setDate(event.target.value)} />
      </div>
      {calendar.error && <Text role="alert">{calendar.error.message}</Text>}
      {calendar.isPending && <Text role="status">Loading calendar…</Text>}
      {current && <Preparation key={selectedDate} date={selectedDate} locations={native.data?.locations ?? []} />}
      <ul className="divide-y">
        {current?.reservations.map((row) => (
          <li key={row.id} className="space-y-2 py-4">
            <Text weight="plus">{row.slot} · {row.operation ?? row.state}</Text>
            {row.order_id && <Link className="underline" to={`/orders/${row.order_id}`}>Open order</Link>}
            {row.gift_message && <Text className="whitespace-pre-line">{row.gift_message}</Text>}
            {row.anonymous_gift && <Text size="small">Keep sender anonymous</Text>}
            {row.delivery_details?.access_instructions && <Text className="whitespace-pre-line">{row.delivery_details.access_instructions}</Text>}
            {row.delivery_details?.preferred_timing && <Text size="small">Requested timing · {row.delivery_details.preferred_timing}</Text>}
            {row.delivery_details?.safe_drop && <Text size="small">Safe drop permitted if suitable</Text>}
            {row.state === "booked" && (
              <div className="flex flex-wrap gap-2 print:hidden">
                {(["preparing", "ready", "fulfilled", "exception"] as const).map((operation) =>
                  <Button key={operation} variant="secondary" size="small"
                    onClick={() => save.mutate({ action: "operation", id: row.id, operation })}>
                    {operation}
                  </Button>
                )}
              </div>
            )}
            <HandoffSummary handoff={row.handoff} proof={row.delivery_proof} />
            {row.state === "booked" && row.operation === "ready" && (
              <HandoffForms id={row.id} delivery={row.quote?.method === "delivery"} handoff={row.handoff}
                onDone={() => { void calendar.refetch() }} />
            )}
            {row.schedule_history?.map((change) => (
              <Text key={change.at} size="small">
                Rescheduled from {change.from.date} {change.from.slot} to {change.to.date} {change.to.slot} · {change.reason}
              </Text>
            ))}
            {row.state === "booked" && row.order_id && !["ready", "fulfilled"].includes(row.operation ?? "") && (
              <Reschedule id={row.id} onDone={() => { void calendar.refetch() }} />
            )}
            {(row.state === "booked" || row.state === "exception") && row.operation !== "fulfilled" && (
              <details className="print:hidden">
                <summary className="cursor-pointer text-sm underline">Release capacity after cancellation</summary>
                <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => {
                  event.preventDefault()
                  const form = new FormData(event.currentTarget)
                  save.mutate({ action: "release_cancelled", id: row.id, reason: stringField(form, "reason") })
                }}>
                  <label className="grid gap-1">
                    Release reason
                    <Input name="reason" minLength={10} maxLength={240} required />
                  </label>
                  <Button type="submit" variant="secondary" isLoading={save.isPending}>Verify cancellation and release</Button>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
      {current?.reservations.length === 0 && <Text>No reservations for this date.</Text>}
      {current && (
        <div className="space-y-6 print:hidden">
          <Heading level="h2">Service rules</Heading>
          <label className="block">Edit rule<select className={field} value={ruleId} onChange={(event) => setRuleId(event.target.value)}>
            <option value="">New rule</option>
            {current.rules.map((rule) => <option key={rule.id} value={rule.id}>{rule.name}</option>)}
          </select></label>
          {native.error && <Text role="alert">{native.error.message}</Text>}
          {native.data && <RuleForm key={ruleId} rule={current.rules.find(({ id }) => id === ruleId)}
            locations={native.data.locations} shipping={native.data.shipping} date={selectedDate}
            save={(body) => save.mutate(body)} busy={save.isPending} />}
          {current.rules.length > 0 && (
            <form onSubmit={updateOverride} className="grid gap-3 sm:grid-cols-2">
              <Heading level="h2" className="sm:col-span-2">Date override</Heading>
              <label>Rule<select className={field} name="rule_id" required>
                {current.rules.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select></label>
              <label className="flex items-center gap-2"><input type="checkbox" name="closed" /> Closed for this date</label>
              <label>Replacement times<Input name="slots" placeholder="10:00, 14:00" /></label>
              <label>Replacement cutoff<Input name="cutoff" type="time" /></label>
              <label>Replacement capacity<Input name="capacity" type="number" min={1} /></label>
              <label>Surcharge (AUD cents)<Input name="surcharge_cents" type="number" min={0} defaultValue={0} /></label>
              <Button className="justify-self-start" type="submit" isLoading={save.isPending}>Save date override</Button>
            </form>
          )}
          {save.error && <Text role="alert">{save.error.message}</Text>}
          {save.isSuccess && <Text role="status">Saved.</Text>}
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Florist calendar", icon: Calendar })
export default FloristCalendar
