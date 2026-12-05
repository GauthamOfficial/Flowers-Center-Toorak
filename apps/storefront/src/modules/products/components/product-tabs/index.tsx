"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Accordion from "./accordion"
import { HttpTypes } from "@medusajs/types"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const Paragraphs = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col gap-3 pb-6 pt-2 text-sm font-light leading-relaxed text-[var(--florist-muted)]">{children}</div>
)

/** Florist information that applies to every product. Store policies live on their own pages. */
const ProductTabs = (_props: ProductTabsProps) => {
  const tabs = [
    {
      label: "Delivery and pickup",
      content: (
        <Paragraphs>
          <p>Choose a delivery or pickup date and time at checkout. Available days, delivery areas and fees are shown for your address before you pay.</p>
          <p><LocalizedClientLink href="/shipping" className="underline underline-offset-4">Delivery information</LocalizedClientLink></p>
        </Paragraphs>
      ),
    },
    {
      label: "Caring for your flowers",
      content: (
        <Paragraphs>
          <p>Trim stems on an angle and place them in clean, cool water as soon as they arrive. Keep them away from direct sun, heaters and ripening fruit.</p>
          <p>Refresh the water every second day and remove fading stems to keep the arrangement at its best.</p>
        </Paragraphs>
      ),
    },
    {
      label: "Returns and refunds",
      content: (
        <Paragraphs>
          <p>Fresh flowers are perishable. If anything is not right with your order, contact us on the day it arrives so we can help.</p>
          <p><LocalizedClientLink href="/returns" className="underline underline-offset-4">Returns and refunds policy</LocalizedClientLink></p>
        </Paragraphs>
      ),
    },
  ]

  return (
    <div className="w-full">
      <Accordion type="multiple">
        {tabs.map((tab) => (
          <Accordion.Item key={tab.label} title={tab.label} headingSize="medium" value={tab.label}>
            {tab.content}
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  )
}

export default ProductTabs
