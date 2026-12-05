import { retrieveOrder } from "@lib/data/orders"
import OrderDetailsTemplate from "@modules/order/templates/order-details-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import ReviewPurchase from "@modules/order/components/review-purchase"

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)

  if (!order) {
    notFound()
  }

  return {
    title: `Order #${order.display_id}`,
    description: `View your order`,
  }
}

export default async function OrderDetailPage(props: Props) {
  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)

  if (!order) {
    notFound()
  }

  const canReview = order.status !== "canceled" &&
    order.payment_collections?.some((collection) => collection.status === "completed")
  return (
    <>
      <OrderDetailsTemplate order={order} />
      {canReview && order.items?.map((item) => (
        <ReviewPurchase key={item.id} itemId={item.id} orderId={order.id} product={item.product_title || item.title} />
      ))}
    </>
  )
}
