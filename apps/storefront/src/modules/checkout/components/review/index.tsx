"use client"

import { Heading, Text, clx } from "@modules/common/components/ui"

import PaymentButton from "../payment-button"
import { useSearchParams } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import type { CheckoutBooking } from "@lib/data/florist-checkout"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const Review = ({ cart, appointmentRequired, booking }: {
  cart: HttpTypes.StoreCart
  appointmentRequired?: boolean
  booking?: CheckoutBooking | null
}) => {
  const searchParams = useSearchParams()

  const isOpen = searchParams.get("step") === "review"

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const previousStepsCompleted =
    cart.shipping_address &&
    (cart.shipping_methods?.length ?? 0) > 0 &&
    (cart.payment_collection || paidByGiftcard)

  return (
    <div className="florist-panel">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className={clx(
            "flex flex-row text-3xl-regular gap-x-2 items-baseline",
            {
              "opacity-50 pointer-events-none select-none": !isOpen,
            }
          )}
        >
          Review
        </Heading>
      </div>
      {isOpen && appointmentRequired && !booking && (
        <p role="alert" className="mb-4 text-sm text-red-800">Your current booking could not be verified. Review your cart before placing the order.</p>
      )}
      {isOpen && previousStepsCompleted && (!appointmentRequired || booking) && (
        <>
          {booking && (
            <dl className="mb-6 grid gap-3 border-y border-ui-border-base py-4 text-sm" aria-label="Booking summary">
              <div>
                <dt className="font-semibold">{booking.method === "pickup" ? "Pickup" : "Delivery date"}</dt>
                <dd>
                  {new Intl.DateTimeFormat("en-AU", { dateStyle: "long", timeZone: "UTC" }).format(new Date(booking.date))}
                  {booking.method === "pickup" && ` at ${booking.slot} Melbourne time`}
                </dd>
              </div>
              {booking.gift_message && <div><dt className="font-semibold">Gift card</dt><dd className="whitespace-pre-wrap">{booking.gift_message}</dd></div>}
              {booking.anonymous_gift && <div><dt className="font-semibold">Sender privacy</dt><dd>Leave the sender’s name off the gift card.</dd></div>}
              {booking.delivery_details?.access_instructions && <div><dt className="font-semibold">Delivery instructions</dt><dd className="whitespace-pre-wrap">{booking.delivery_details.access_instructions}</dd></div>}
              {booking.delivery_details?.preferred_timing && <div><dt className="font-semibold">Preferred timing</dt><dd>{booking.delivery_details.preferred_timing}</dd></div>}
              {booking.delivery_details?.safe_drop && <div><dt className="font-semibold">Safe drop</dt><dd>Permitted if there is a suitable place.</dd></div>}
            </dl>
          )}
          <div className="flex items-start gap-x-1 w-full mb-6">
            <div className="w-full">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                By placing the order, you accept our{" "}
                <LocalizedClientLink href="/terms" className="underline">terms</LocalizedClientLink>{" "}
                and <LocalizedClientLink href="/returns" className="underline">returns policy</LocalizedClientLink>.
                {" "}See our <LocalizedClientLink href="/privacy" className="underline">privacy policy</LocalizedClientLink>{" "}
                for how we use your details.
              </Text>
            </div>
          </div>
          <PaymentButton cart={cart} data-testid="submit-order-button" />
        </>
      )}
    </div>
  )
}

export default Review
