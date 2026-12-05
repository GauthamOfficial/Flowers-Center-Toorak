import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
}

export default async function Checkout({
  searchParams,
}: {
  searchParams: Promise<{ shipping_option?: string | string[]; step?: string }>
}) {
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const customer = await retrieveCustomer()
  const { shipping_option, step } = await searchParams

  return (
    <div className="content-container grid grid-cols-1 gap-8 py-10 small:grid-cols-[1fr_400px] small:gap-10 small:py-14">
      <PaymentWrapper cart={cart}>
        <CheckoutForm cart={cart} customer={customer} selectedOption={shipping_option} step={step} />
      </PaymentWrapper>
      <CheckoutSummary cart={cart} />
    </div>
  )
}
