"use client"

import { addToCart } from "@lib/data/cart"
import { useIntersection } from "@lib/hooks/use-in-view"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { isVariantInStock } from "@lib/util/inventory"
import { convertToLocale } from "@lib/util/money"
import type { GiftChoice } from "@lib/data/florist-gifts"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import Divider from "@modules/common/components/divider"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { isEqual } from "lodash"
import { useParams, usePathname } from "next/navigation"
import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"
import { useRouter } from "next/navigation"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
  giftChoices?: GiftChoice[]
  giftOnly?: boolean
  /** Inside a dialog: leave the page address alone and skip the sticky mobile bar. */
  compact?: boolean
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt) => {
    if (varopt.option_id) acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

const getDefaultVariant = (product: HttpTypes.StoreProduct) =>
  product.variants?.find(isVariantInStock) ?? product.variants?.[0]

export default function ProductActions({
  product,
  region,
  disabled,
  giftChoices = [],
  giftOnly = false,
  compact = false,
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  // Preselected on the server so the form posts a valid variant without JavaScript.
  // Apply an explicit variant from `?v_id=` after hydration.
  const [options, setOptions] = useState<Record<string, string | undefined>>(
    () => optionsAsKeymap(getDefaultVariant(product)?.options ?? null) ?? {}
  )
  const [isUrlVariantApplied, setIsUrlVariantApplied] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [cartError, setCartError] = useState<string | null>(null)
  const [selectedGifts, setSelectedGifts] = useState<string[]>([])
  const addPending = useRef(false)
  const giftGroupId = useRef<string>(undefined)
  const countryCode = useParams().countryCode as string

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  // update the options when a variant is selected
  const setOptionValue = (optionId: string, value: string) => {
    giftGroupId.current = undefined
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  //check if the selected options produce a valid variant
  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    if (compact) {
      return
    }
    const variantId = new URLSearchParams(window.location.search).get("v_id")
    const variant = product.variants?.find((v) => v.id === variantId)
    if (variant) {
      setOptions(optionsAsKeymap(variant.options) ?? {})
    }
    setIsUrlVariantApplied(true)
  }, [product.variants, compact])

  useEffect(() => {
    if (compact || !isUrlVariantApplied) {
      return
    }

    const params = new URLSearchParams(window.location.search)
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    router.replace(pathname + "?" + params.toString())
  }, [selectedVariant, isValidVariant, isUrlVariantApplied, compact])

  const inStock = useMemo(
    () => isVariantInStock(selectedVariant),
    [selectedVariant]
  )

  const actionsRef = useRef<HTMLDivElement>(null)

  const inView = useIntersection(actionsRef, "0px")

  // add the selected variant to the cart
  const handleAddToCart = async () => {
    if (!selectedVariant?.id || giftOnly || addPending.current) return
    addPending.current = true

    setIsAdding(true)
    setCartError(null)
    try {
      giftGroupId.current ??= crypto.randomUUID()
      await addToCart({
        variantId: selectedVariant.id, quantity: 1, countryCode,
        giftVariantIds: selectedGifts, giftGroupId: giftGroupId.current,
      })
      giftGroupId.current = undefined
      setSelectedGifts([])
      notifyCartUpdated()
    } catch (error) {
      setCartError(error instanceof Error ? error.message : "The item could not be added to your cart.")
    } finally {
      addPending.current = false
      setIsAdding(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    handleAddToCart()
  }

  return (
    <>
      <div className="flex flex-col gap-y-2" ref={actionsRef}>
        <form
          method="post"
          action={`/${countryCode}/cart/add`}
          onSubmit={handleSubmit}
          className="flex flex-col gap-y-2"
          {...{
            toolname: "add_to_cart",
            tooldescription:
              "Add the selected product variant to the shopping cart",
          }}
        >
          <input type="hidden" name="product_id" value={product.id} />
          <input
            type="hidden"
            name="variant_id"
            value={isValidVariant ? selectedVariant?.id ?? "" : ""}
          />
          <input type="hidden" name="quantity" value="1" />
          <div>
            {(product.variants?.length ?? 0) > 1 && (
              <div className="flex flex-col gap-y-4">
                {(product.options || []).map((option) => {
                  return (
                    <div key={option.id}>
                      <OptionSelect
                        option={option}
                        current={options[option.id]}
                        updateOption={setOptionValue}
                        title={option.title ?? ""}
                        name={`options[${option.id}]`}
                        data-testid="product-options"
                        disabled={!!disabled || isAdding}
                      />
                    </div>
                  )
                })}
                <Divider />
              </div>
            )}
          </div>

          <ProductPrice product={product} variant={selectedVariant} />

          {!giftOnly && giftChoices.length > 0 && (
            <fieldset className="mt-4 space-y-2 border-t border-ui-border-base pb-2 pt-4" disabled={isAdding || !inStock}>
              <legend className="florist-footer-heading !text-[var(--florist-muted)] px-1">Add a gift</legend>
              {giftChoices.map((gift) => (
                <label key={gift.variantId} className="flex min-h-10 items-center gap-3 text-sm">
                  <input type="checkbox" name="gift_variant_id" value={gift.variantId}
                    checked={selectedGifts.includes(gift.variantId)}
                    onChange={(event) => {
                      const checked = event.target.checked
                      giftGroupId.current = undefined
                      setSelectedGifts((current) => checked
                        ? [...current, gift.variantId] : current.filter((id) => id !== gift.variantId))
                    }} />
                  <span className="flex-1">{gift.title}</span>
                  <span>{convertToLocale({ amount: gift.amount, currency_code: region.currency_code })}</span>
                </label>
              ))}
            </fieldset>
          )}
          {selectedVariant && isValidVariant && (
            <p
              className="text-small-regular text-ui-fg-subtle"
              data-testid="product-availability"
            >
              {giftOnly ? "Available as a gift add-on" : inStock ? "In stock" : "Out of stock"}
            </p>
          )}

          <Button
            type="submit"
            disabled={
              !inStock ||
              !selectedVariant ||
              !!disabled ||
              giftOnly ||
              isAdding ||
              !isValidVariant
            }
            variant="primary"
            className="w-full h-12"
            isLoading={isAdding}
            data-testid="add-product-button"
          >
            {giftOnly
              ? "Gift add-on only"
              : !selectedVariant
              ? "Select variant"
              : !inStock || !isValidVariant
              ? "Out of stock"
              : "Add to cart"}
          </Button>
          {cartError && <p role="alert" className="text-sm text-red-800">{cartError}</p>}
        </form>
        <MobileActions
          product={product}
          variant={selectedVariant}
          options={options}
          updateOptions={setOptionValue}
          inStock={inStock}
          handleAddToCart={handleAddToCart}
          isAdding={isAdding}
          show={!compact && !inView && !giftOnly}
          optionsDisabled={!!disabled || isAdding}
        />
      </div>
    </>
  )
}
