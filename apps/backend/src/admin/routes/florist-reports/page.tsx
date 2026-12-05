import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChartBar } from "@medusajs/icons"
import { Button, Container, Heading, Input, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState, type FormEvent } from "react"
import { adminRequest, stringField } from "../../lib/requests"

type ProductRow = { label: string; sku: string; units: number; revenue: string }
type CapacityRow = {
  rule_id: string; name: string; method: string; booked: number; payment_pending: number
  exceptions: number; offered: number; utilisation: number | null
}
type Report = {
  from: string; to: string; truncated: boolean
  basis: Record<string, string>
  sales: {
    orders: number; excluded_orders: number; paid_orders: number
    merchandise: string; discounts: string; delivery: string; tax: string; order_total: string
    captured: string; refunded: string; refunded_orders: number; net_captured: string; average_order_value: string
    products: ProductRow[]; promotions: { code: string; orders: number }[]
  }
  capacity: CapacityRow[]
}

const endpoint = "/admin/florist/reports"
const aud = (value: string) => new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(Number(value))

async function download(range: { from: string; to: string }, dataset: string) {
  const query = new URLSearchParams({ ...range, format: "csv", dataset })
  const response = await fetch(`${endpoint}?${query}`, { credentials: "same-origin" })
  if (!response.ok) {
    throw new Error((await response.json()).message ?? "The export could not be created.")
  }
  const link = document.createElement("a")
  link.href = URL.createObjectURL(await response.blob())
  link.download = `florist-${dataset}-${range.from}-to-${range.to}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}

const FloristReports = () => {
  const [range, setRange] = useState<{ from?: string; to?: string }>({})
  const [exportError, setExportError] = useState("")
  const report = useQuery({
    queryKey: ["florist-reports", range],
    queryFn: () => adminRequest<Report>(`${endpoint}?${new URLSearchParams(range as Record<string, string>)}`),
    retry: false,
  })
  const data = report.data
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setRange({ from: stringField(form, "from"), to: stringField(form, "to") })
  }
  const exportCsv = (dataset: string) => {
    if (!data) return
    setExportError("")
    download({ from: data.from, to: data.to }, dataset).catch((error: Error) => setExportError(error.message))
  }
  const figures = data && [
    ["Orders", String(data.sales.orders)],
    ["Paid orders", String(data.sales.paid_orders)],
    ["Merchandise", aud(data.sales.merchandise)],
    ["Discounts", aud(data.sales.discounts)],
    ["Delivery", aud(data.sales.delivery)],
    ["Tax", aud(data.sales.tax)],
    ["Order totals", aud(data.sales.order_total)],
    ["Captured", aud(data.sales.captured)],
    [`Refunded (${data.sales.refunded_orders} orders)`, aud(data.sales.refunded)],
    ["Net captured", aud(data.sales.net_captured)],
    ["Average paid order", aud(data.sales.average_order_value)],
  ]

  return (
    <Container className="space-y-6">
      <Heading level="h1">Florist reports</Heading>
      <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
        <label className="grid gap-1">From (Melbourne)<Input type="date" name="from" defaultValue={data?.from} key={`from-${data?.from}`} required /></label>
        <label className="grid gap-1">To (Melbourne)<Input type="date" name="to" defaultValue={data?.to} key={`to-${data?.to}`} required /></label>
        <Button type="submit" variant="secondary" isLoading={report.isFetching}>Show report</Button>
      </form>
      <Text size="small">Up to 92 days. Exports omit customer and recipient contact details.</Text>
      {report.error && <Text role="alert">{report.error.message}</Text>}
      {report.isPending && <Text role="status">Loading the report…</Text>}
      {data && <>
        {data.truncated && <Text role="alert">This period has more orders than one report can include. Choose a shorter range.</Text>}
        <section aria-labelledby="sales-heading" className="space-y-3">
          <h2 id="sales-heading" className="text-lg font-semibold">Sales {data.from} to {data.to}</h2>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
            {figures?.map(([label, value]) => (
              <div key={label}><dt className="text-ui-fg-subtle text-sm">{label}</dt><dd className="font-medium">{value}</dd></div>
            ))}
          </dl>
          <Text size="small">{data.basis.sales_date} {data.basis.net_captured} Amounts in {data.basis.currency}.</Text>
          {data.sales.excluded_orders > 0 && <Text size="small">{data.sales.excluded_orders} cancelled, draft or archived orders are excluded from sales.</Text>}
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={() => exportCsv("orders")}>Export orders CSV</Button>
            <Button size="small" variant="secondary" onClick={() => exportCsv("products")}>Export products CSV</Button>
            <Button size="small" variant="secondary" onClick={() => exportCsv("capacity")}>Export capacity CSV</Button>
          </div>
          {exportError && <Text role="alert">{exportError}</Text>}
        </section>
        <section aria-labelledby="products-heading" className="space-y-2">
          <h2 id="products-heading" className="text-lg font-semibold">Product and variant sales</h2>
          {data.sales.products.length === 0 ? <Text>No product sales in this period.</Text> : (
            <div className="overflow-auto">
              <table className="w-full min-w-96 text-left">
                <thead><tr><th scope="col">Product</th><th scope="col">SKU</th><th scope="col">Units</th><th scope="col">Revenue</th></tr></thead>
                <tbody>{data.sales.products.map((row) => (
                  <tr key={`${row.label}-${row.sku}`} className="border-t border-ui-border-base">
                    <th scope="row" className="py-2 font-normal">{row.label}</th><td>{row.sku}</td><td>{row.units}</td><td>{aud(row.revenue)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
        <section aria-labelledby="promotions-heading" className="space-y-2">
          <h2 id="promotions-heading" className="text-lg font-semibold">Promotion usage</h2>
          {data.sales.promotions.length === 0 ? <Text>No promotion codes used.</Text> : (
            <ul>{data.sales.promotions.map((row) => <li key={row.code}>{row.code} · {row.orders} orders</li>)}</ul>
          )}
        </section>
        <section aria-labelledby="capacity-heading" className="space-y-2">
          <h2 id="capacity-heading" className="text-lg font-semibold">Delivery zones and capacity</h2>
          <Text size="small">{data.basis.capacity_date}</Text>
          <div className="overflow-auto">
            <table className="w-full min-w-96 text-left">
              <thead><tr><th scope="col">Rule</th><th scope="col">Method</th><th scope="col">Booked</th>
                <th scope="col">Payment pending</th><th scope="col">Exceptions</th><th scope="col">Offered</th><th scope="col">Utilisation</th></tr></thead>
              <tbody>{data.capacity.map((row) => (
                <tr key={row.rule_id} className="border-t border-ui-border-base">
                  <th scope="row" className="py-2 font-normal">{row.name}</th><td>{row.method}</td><td>{row.booked}</td>
                  <td>{row.payment_pending}</td><td>{row.exceptions}</td><td>{row.offered}</td>
                  <td>{row.utilisation === null ? "Closed" : `${row.utilisation}%`}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </>}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Florist reports", icon: ChartBar })
export default FloristReports
