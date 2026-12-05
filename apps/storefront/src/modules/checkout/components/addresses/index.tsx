"use client"
import { setAddresses, setPickupAddresses } from "@lib/data/cart"
import type { PickupOption } from "@lib/data/florist-checkout"
import useToggleState from "@lib/hooks/use-toggle-state"
import compareAddresses from "@lib/util/compare-addresses"
import { CheckCircleSolid } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import Divider from "@modules/common/components/divider"
import { Heading, Text } from "@modules/common/components/ui"
import Spinner from "@modules/common/icons/spinner"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useActionState, useMemo, useState } from "react"
import BillingAddress from "../billing_address"
import ErrorMessage from "../error-message"
import ShippingAddress from "../shipping-address"
import { SubmitButton } from "../submit-button"

const Addresses = ({
  cart,
  customer,
  pickupOptions,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  pickupOptions: PickupOption[]
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "address"
  const savedPickup = cart?.metadata?.florist_fulfillment === "pickup"
  const deliveryCart = useMemo(
    () => cart && savedPickup ? { ...cart, shipping_address: undefined } : cart,
    [cart, savedPickup]
  )
  const [pickup, setPickup] = useState(savedPickup)
  const pickupMode = pickup && pickupOptions.length > 0

  const { state: sameAsBilling, toggle: toggleSameAsBilling } = useToggleState(
    cart?.shipping_address && cart?.billing_address
      ? compareAddresses(cart?.shipping_address, cart?.billing_address)
      : true
  )

  const handleEdit = () => {
    router.push(pathname + "?step=address")
  }

  const [message, formAction] = useActionState(setAddresses, null)
  const [pickupMessage, pickupAction] = useActionState(setPickupAddresses, null)

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className="flex flex-row text-3xl-regular gap-x-2 items-baseline"
        >
          {isOpen ? "Contact and fulfillment" : savedPickup ? "Pickup details" : "Delivery address"}
          {!isOpen && <CheckCircleSolid />}
        </Heading>
        {!isOpen && cart?.shipping_address && (
          <Text>
            <button
              onClick={handleEdit}
              className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              data-testid="edit-address-button"
            >
              Edit
            </button>
          </Text>
        )}
      </div>
      {isOpen && pickupOptions.length > 0 && (
        <fieldset className="mb-6 flex flex-wrap gap-4">
          <legend className="mb-2 font-medium">How would you like to receive your order?</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="fulfillment_mode" checked={!pickupMode} onChange={() => setPickup(false)} />
            Local delivery
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="fulfillment_mode" checked={pickupMode} onChange={() => setPickup(true)} />
            Collect in store
          </label>
        </fieldset>
      )}
      {isOpen && pickupMode ? (
        <form action={pickupAction} className="space-y-5">
          <label className="grid gap-2 font-medium">
            Pickup location
            <select name="pickup_location" required className="min-h-11 rounded border border-ui-border-base bg-white px-3"
              defaultValue={String(cart?.metadata?.florist_pickup_location ?? pickupOptions[0]?.location_id ?? "")}>
              {pickupOptions.map(({ location_id, name, address }) => (
                <option key={location_id} value={location_id}>
                  {name} · {address.address_1}, {address.city} {address.postal_code}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1">Collector first name
              <input className="min-h-11 rounded border border-ui-border-base px-3" name="collector.first_name"
                maxLength={100} required defaultValue={savedPickup ? cart?.shipping_address?.first_name ?? "" : ""} />
            </label>
            <label className="grid gap-1">Collector last name
              <input className="min-h-11 rounded border border-ui-border-base px-3" name="collector.last_name"
                maxLength={100} required defaultValue={savedPickup ? cart?.shipping_address?.last_name ?? "" : ""} />
            </label>
            <label className="grid gap-1">Collector phone
              <input className="min-h-11 rounded border border-ui-border-base px-3" type="tel" name="collector.phone"
                maxLength={40} required defaultValue={savedPickup ? cart?.shipping_address?.phone ?? "" : ""} />
            </label>
            <label className="grid gap-1">Order confirmation email
              <input className="min-h-11 rounded border border-ui-border-base px-3" type="email" name="email"
                autoComplete="email" maxLength={254} required defaultValue={cart?.email ?? customer?.email ?? ""} />
            </label>
          </div>
          <Heading level="h2">Billing address</Heading>
          <BillingAddress cart={cart} />
          <SubmitButton data-testid="submit-pickup-address-button">Choose pickup date and time</SubmitButton>
          <ErrorMessage error={pickupMessage} data-testid="pickup-address-error-message" />
        </form>
      ) : isOpen ? (
        <form action={formAction}>
          <div className="pb-8">
            <ShippingAddress
              customer={customer}
              checked={sameAsBilling}
              onChange={toggleSameAsBilling}
              cart={deliveryCart}
            />

            {!sameAsBilling && (
              <div>
                <Heading
                  level="h2"
                  className="text-3xl-regular gap-x-4 pb-6 pt-8"
                >
                  Billing address
                </Heading>

                <BillingAddress cart={cart} />
              </div>
            )}
            <SubmitButton className="mt-6" data-testid="submit-address-button">
              Continue to delivery
            </SubmitButton>
            <ErrorMessage error={message} data-testid="address-error-message" />
          </div>
        </form>
      ) : (
        <div>
          <div className="text-small-regular">
            {cart && cart.shipping_address ? (
              <div className="flex items-start gap-x-8">
                <div className="flex items-start gap-x-1 w-full">
                  <div
                    className="flex flex-col w-1/3"
                    data-testid="shipping-address-summary"
                  >
                    <Text className="txt-medium-plus text-ui-fg-base mb-1">
                      {savedPickup ? "Pickup location" : "Delivery address"}
                    </Text>
                    <Text className="txt-medium text-ui-fg-subtle">
                      {cart.shipping_address.first_name}{" "}
                      {cart.shipping_address.last_name}
                    </Text>
                    {cart.shipping_address.company && (
                      <Text className="txt-medium text-ui-fg-subtle">{cart.shipping_address.company}</Text>
                    )}
                    <Text className="txt-medium text-ui-fg-subtle">
                      {cart.shipping_address.address_1}{" "}
                      {cart.shipping_address.address_2}
                    </Text>
                    <Text className="txt-medium text-ui-fg-subtle">
                      {cart.shipping_address.postal_code},{" "}
                      {cart.shipping_address.city}
                    </Text>
                    <Text className="txt-medium text-ui-fg-subtle">
                      {cart.shipping_address.country_code?.toUpperCase()}
                    </Text>
                  </div>

                  <div
                    className="flex flex-col w-1/3 "
                    data-testid="shipping-contact-summary"
                  >
                    <Text className="txt-medium-plus text-ui-fg-base mb-1">
                      Contact
                    </Text>
                    <Text className="txt-medium text-ui-fg-subtle">
                      {cart.shipping_address.phone}
                    </Text>
                    <Text className="txt-medium text-ui-fg-subtle">
                      {cart.email}
                    </Text>
                  </div>

                  <div
                    className="flex flex-col w-1/3"
                    data-testid="billing-address-summary"
                  >
                    <Text className="txt-medium-plus text-ui-fg-base mb-1">
                      Billing Address
                    </Text>

                    {sameAsBilling ? (
                      <Text className="txt-medium text-ui-fg-subtle">
                        Billing and delivery address are the same.
                      </Text>
                    ) : (
                      <>
                        <Text className="txt-medium text-ui-fg-subtle">
                          {cart.billing_address?.first_name}{" "}
                          {cart.billing_address?.last_name}
                        </Text>
                        <Text className="txt-medium text-ui-fg-subtle">
                          {cart.billing_address?.address_1}{" "}
                          {cart.billing_address?.address_2}
                        </Text>
                        <Text className="txt-medium text-ui-fg-subtle">
                          {cart.billing_address?.postal_code},{" "}
                          {cart.billing_address?.city}
                        </Text>
                        <Text className="txt-medium text-ui-fg-subtle">
                          {cart.billing_address?.country_code?.toUpperCase()}
                        </Text>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <Spinner />
              </div>
            )}
          </div>
        </div>
      )}
      <Divider className="mt-8" />
    </div>
  )
}

export default Addresses
