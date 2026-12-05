import { Heading } from "@modules/common/components/ui"
import CartTotals from "@modules/common/components/cart-totals"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OrderDetails from "@modules/order/components/order-details"
import ShippingDetails from "@modules/order/components/shipping-details"
import PaymentDetails from "@modules/order/components/payment-details"
import { HttpTypes } from "@medusajs/types"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
  booking?: { date?: string; slot?: string; method?: "delivery" | "pickup" }
}

export default function OrderCompletedTemplate({
  order,
  booking,
}: OrderCompletedTemplateProps) {
  const date = booking?.date && new Intl.DateTimeFormat("en-AU", {
    dateStyle: "long", timeZone: "UTC",
  }).format(new Date(booking.date))
  return (
    <div className="py-6 min-h-[calc(100vh-64px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-10 max-w-4xl h-full w-full">
        <div
          className="flex flex-col gap-4 max-w-4xl h-full bg-white w-full py-10"
          data-testid="order-complete-container"
        >
          <Heading
            level="h1"
            className="flex flex-col gap-y-3 text-ui-fg-base text-3xl mb-4"
          >
            <span>Thank you!</span>
            <span>Your order was placed successfully.</span>
          </Heading>
          <OrderDetails order={order} />
          {date && (
            <p className="text-sm">
              {booking?.method === "pickup"
                ? `Pickup on ${date}${booking.slot ? ` at ${booking.slot} Melbourne time` : ""}. Bring your order number when you collect.`
                : `Delivery on ${date}.`}
            </p>
          )}
          <Heading level="h2" className="flex flex-row text-3xl-regular">
            Summary
          </Heading>
          <Items order={order} />
          <CartTotals totals={order} />
          <ShippingDetails order={order} pickup={booking?.method === "pickup"} />
          <PaymentDetails order={order} />
          <Help />
        </div>
      </div>
    </div>
  )
}
