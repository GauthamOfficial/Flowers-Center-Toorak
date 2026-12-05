"use client"

import { useToggleRefinement } from "react-instantsearch"

import { IN_STOCK_ATTRIBUTE } from "./attributes"

/**
 * Hides products that cannot be bought right now. Products that do not track
 * stock or allow backorders always count as in stock. Hides itself when no
 * product in the current results is in stock.
 */
const InStockToggle = () => {
  const { value, refine, canRefine } = useToggleRefinement({
    attribute: IN_STOCK_ATTRIBUTE,
    on: true,
  })

  if (!canRefine) {
    return null
  }

  return (
    <label className="flex cursor-pointer items-center gap-x-2">
      <input
        type="checkbox"
        checked={value.isRefined}
        onChange={() => refine(value)}
        className="shrink-0 accent-ui-fg-interactive"
        data-testid="in-stock-toggle"
      />
      <span className="txt-compact-small-plus text-ui-fg-subtle">
        In stock only
      </span>
      {typeof value.count === "number" && (
        <span className="text-small-regular text-ui-fg-muted">
          ({value.count})
        </span>
      )}
    </label>
  )
}

export default InStockToggle
