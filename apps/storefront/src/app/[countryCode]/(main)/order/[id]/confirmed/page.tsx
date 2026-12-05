import { retrieveOrder } from "@lib/data/orders"
import OrderCompletedTemplate from "@modules/order/templates/order-completed-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import { sdk } from "@lib/config"
import { getFloristOrderHeaders } from "@lib/data/florist-grant"

type Props = {
  params: Promise<{ id: string }>
}
type Booking = {
  status: "pending" | "confirmed"
  date?: string
  slot?: string
  method?: "delivery" | "pickup"
}
export const metadata: Metadata = {
  title: "Order status",
  robots: { index: false, follow: false },
}

export default async function OrderConfirmedPage(props: Props) {
  const params = await props.params
  let booking: Booking | null = null
  if (process.env.FLORIST_CHECKOUT_SALES_CHANNEL_ID) {
    const grant = await getFloristOrderHeaders(params.id)
    if (!grant["x-florist-order-grant"]) {
      notFound()
    }
    booking = await sdk.client.fetch<Booking>(`/store/florist/orders/${encodeURIComponent(params.id)}/booking`, {
      method: "GET", headers: grant, cache: "no-store",
    }).catch(() => null)
    if (booking?.status !== "confirmed") {
      return (
        <section className="content-container py-14">
          <h1 className="florist-heading mb-5">Order confirmation pending</h1>
          <p>We’re checking the payment and booking. Refresh this page for the latest status.</p>
        </section>
      )
    }
  }
  const order = await retrieveOrder(params.id, true).catch(() => null)

  if (!order) {
    return notFound()
  }

  return <OrderCompletedTemplate order={order} booking={booking ?? undefined} />
}
