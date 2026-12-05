import { PRODUCT_INDEX_NAME, priceAttribute } from "@lib/search-client"

export const OPTION_VALUES_ATTRIBUTE = "option_values"
export const CATEGORY_ATTRIBUTE = "category"
// The index calls the product's tags "labels".
export const LABELS_ATTRIBUTE = "labels"
// True when at least one variant can be bought now.
export const IN_STOCK_ATTRIBUTE = "in_stock"

export const getSortOptions = (currencyCode: string) => {
  const minPrice = priceAttribute("min_price", currencyCode)

  return [
    { value: PRODUCT_INDEX_NAME, label: "Recommended" },
    // Paid, non-cancelled units over the last 90 days, refreshed hourly.
    { value: `${PRODUCT_INDEX_NAME}/sort/units_sold:desc`, label: "Best selling" },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/created_at:desc`,
      label: "Newest",
    },
        {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:asc`,
      label: "Price: low to high",
    },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:desc`,
      label: "Price: high to low",
    },
    { value: `${PRODUCT_INDEX_NAME}/sort/title:asc`, label: "Name: A to Z" },
    { value: `${PRODUCT_INDEX_NAME}/sort/title:desc`, label: "Name: Z to A" },
  ]
}
