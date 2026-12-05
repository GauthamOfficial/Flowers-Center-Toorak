import { Button, Heading, Text } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useRef, useState } from "react"
import type { listPreparation } from "../../../modules/florist-fulfillment/preparation"
import { adminRequest, stringField } from "../../lib/requests"

type Rows = Awaited<ReturnType<typeof listPreparation>>
type Format = "sheet" | "labels" | "csv"
const selectStyle = "min-h-8 w-full border border-ui-border-base bg-ui-bg-field px-2"

export function Preparation({ date, locations }: { date: string; locations: { id: string; name: string }[] }) {
  const [printError, setPrintError] = useState("")
  const printable = useRef<HTMLDivElement>(null)
  const preparation = useMutation({
    mutationFn: async ({ format, params }: { format: Format; params: URLSearchParams }) => {
      const endpoint = `/admin/florist/fulfillment/preparation?${params}`
      if (format === "csv") {
        const response = await fetch(endpoint, { credentials: "same-origin", cache: "no-store" })
        if (!response.ok) {
          const error = await response.json().catch(() => null)
          throw new Error(error?.message ?? "The preparation export could not be downloaded.")
        }
        const url = URL.createObjectURL(await response.blob())
        const link = document.createElement("a")
        link.href = url
        link.download = `florist-preparation-${date}.csv`
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        return null
      }
      const { rows } = await adminRequest<{ rows: Rows }>(endpoint)
      return { format, rows }
    },
  })
  const load = (form: HTMLFormElement | null, format: Format) => {
    if (!form) return
    const values = new FormData(form)
    const params = new URLSearchParams({ date, format })
    for (const key of ["location_id", "method", "operation"]) {
      const value = stringField(values, key)
      if (value) params.set(key, value)
    }
    setPrintError("")
    preparation.mutate({ format, params })
  }
  const print = () => {
    if (!printable.current) return
    const popup = window.open("", "_blank", "popup,width=820,height=700")
    if (!popup) {
      setPrintError("Allow pop-ups for this Admin site to open the print preview.")
      return
    }
    popup.opener = null
    popup.document.title = `Florist preparation · ${date}`
    const style = popup.document.createElement("style")
    style.textContent = "body{font:14px/1.5 system-ui,sans-serif;margin:1.5rem;color:#141414} h2,h3,p{margin:.2rem 0} article{padding:.75rem 0;border-bottom:1px solid #999;break-inside:avoid} ul{margin:.35rem 0} blockquote{white-space:pre-wrap;margin:.35rem 0}"
    popup.document.head.append(style)
    popup.document.body.append(popup.document.importNode(printable.current, true))
    popup.addEventListener("afterprint", () => popup.close(), { once: true })
    popup.focus()
    popup.print()
  }
  const result = preparation.data

  return (
    <details className="space-y-3 rounded-md border border-ui-border-base p-4 print:hidden">
      <summary className="cursor-pointer font-medium">Preparation sheets and labels</summary>
      <Text size="small">Choose paid orders to prepare for {date} in Melbourne. The CSV contains products and schedule only.</Text>
      <form onSubmit={(event) => { event.preventDefault(); load(event.currentTarget, "sheet") }}>
        <fieldset disabled={preparation.isPending} className="grid gap-3 sm:grid-cols-3">
          <label>Location<select name="location_id" className={selectStyle} onChange={() => preparation.reset()}>
            <option value="">All locations</option>
            {locations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>Method<select name="method" className={selectStyle} onChange={() => preparation.reset()}>
            <option value="">Delivery and pickup</option><option value="delivery">Delivery</option><option value="pickup">Pickup</option>
          </select></label>
          <label>Status<select name="operation" className={selectStyle} onChange={() => preparation.reset()}>
            <option value="">All active preparations</option><option value="pending">Not started</option>
            <option value="preparing">Preparing</option><option value="ready">Ready</option>
          </select></label>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button type="submit" variant="secondary">Preparation sheet</Button>
            <Button type="button" variant="secondary" onClick={(event) => load(event.currentTarget.form, "labels")}>Delivery labels</Button>
            <Button type="button" variant="secondary" onClick={(event) => load(event.currentTarget.form, "csv")}>Download CSV</Button>
          </div>
        </fieldset>
      </form>
      {preparation.isPending && <Text role="status">Loading paid orders…</Text>}
      {preparation.error && <Text role="alert">{preparation.error.message}</Text>}
      {printError && <Text role="alert">{printError}</Text>}
      {result && !result.rows.length && <Text role="status">No paid orders for these filters.</Text>}
      {result && result.rows.length > 0 && (
        <>
          <div ref={printable} className="space-y-3 divide-y">
            <Heading level="h3">{result.format === "labels" ? "Delivery labels" : "Preparation sheet"} · {date}</Heading>
            {result.rows.map((row) => (
              <article key={row.order_number} className="space-y-1 py-3">
                <Text weight="plus">#{row.order_number} · {row.slot} · {row.method}</Text>
                {row.label && <div>
                  <p>{row.label.recipient}</p><p>{row.label.company}</p>
                  {row.label.address.filter(Boolean).map((line, index) => <p key={index}>{line}</p>)}
                  <p>{row.label.locality}</p>
                </div>}
                {row.items.length > 0 && <ul className="list-inside list-disc">
                  {row.items.map((item, index) => <li key={index}>
                    {item.quantity} × {[item.title, item.variant, item.sku, item.gift ? "Linked gift" : null].filter(Boolean).join(" · ")}
                  </li>)}
                </ul>}
                {row.gift_message && <blockquote className="whitespace-pre-wrap">{row.gift_message}</blockquote>}
                {row.anonymous_gift && <Text size="small">Keep sender anonymous</Text>}
              </article>
            ))}
          </div>
          <Button type="button" variant="secondary" onClick={print}>Print {result.format === "labels" ? "delivery labels" : "preparation sheet"}</Button>
        </>
      )}
    </details>
  )
}
