import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import { HttpTypes } from "@medusajs/types"
import Addresses from "@modules/checkout/components/addresses"
import Payment from "@modules/checkout/components/payment"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"
import Appointment from "@modules/checkout/components/appointment"
import { listFloristPickupOptions, readCheckoutBooking } from "@lib/data/florist-checkout"

export default async function CheckoutForm({
  cart,
  customer,
  selectedOption,
  step,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  selectedOption?: string | string[]
  step?: string
}) {
  if (!cart) {
    return null
  }

  const channel = process.env.FLORIST_CHECKOUT_SALES_CHANNEL_ID
  const appointmentRequired = Boolean(channel && cart.sales_channel_id === channel)
  const [shippingMethods, paymentMethods, pickupOptions, booking] = await Promise.all([
    listCartShippingMethods(cart.id),
    listCartPaymentMethods(cart.region?.id ?? ""),
    appointmentRequired ? listFloristPickupOptions().catch(() => []) : [],
    appointmentRequired && step === "review" ? readCheckoutBooking() : null,
  ])

  if (!shippingMethods || !paymentMethods) {
    return null
  }
  const selection = appointmentRequired && typeof selectedOption === "string" ? selectedOption :
    cart.shipping_methods?.[0]?.shipping_option_id
  const option = shippingMethods.find(
    (method) => method.id === selection
  ) as (HttpTypes.StoreCartShippingOption & {
    service_zone?: { fulfillment_set?: { type?: string; location?: { id?: string } } }
  }) | undefined
  const fulfillment = option?.service_zone?.fulfillment_set
  const pickup = pickupOptions.find((choice) => choice.shipping_option_id === option?.id)

  return (
    <div className="grid w-full grid-cols-1 gap-y-6">
      <Addresses cart={cart} customer={customer} pickupOptions={pickupOptions} />

      <Shipping cart={cart} availableShippingMethods={shippingMethods} appointmentRequired={appointmentRequired} />
      {appointmentRequired && option && (
        <Appointment
          key={option.id}
          shippingOptionId={option.id}
          method={pickup || fulfillment?.type === "pickup" ? "pickup" : "delivery"}
          locationId={pickup?.location_id ?? fulfillment?.location?.id}
          postcode={cart.shipping_address?.postal_code ?? undefined}
          suburb={cart.shipping_address?.city ?? undefined}
          termsVersion={process.env.FLORIST_TERMS_VERSION ?? ""}
        />
      )}

      <Payment cart={cart} availablePaymentMethods={paymentMethods} />

      <Review cart={cart} appointmentRequired={appointmentRequired} booking={booking} />
    </div>
  )
}
