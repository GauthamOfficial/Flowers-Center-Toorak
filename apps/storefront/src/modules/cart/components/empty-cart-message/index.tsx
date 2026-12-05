import LocalizedClientLink from "@modules/common/components/localized-client-link"

const EmptyCartMessage = () => {
  return (
    <div className="flex flex-col items-start gap-5 py-24 small:py-36" data-testid="empty-cart-message">
      <p className="florist-eyebrow">Your cart</p>
      <h1 className="florist-heading">Nothing here <em>yet</em></h1>
      <p className="florist-intro">Browse seasonal bouquets and arrangements, then choose a delivery or pickup date at checkout.</p>
      <LocalizedClientLink href="/store" className="florist-action mt-2">Shop flowers</LocalizedClientLink>
    </div>
  )
}

export default EmptyCartMessage
