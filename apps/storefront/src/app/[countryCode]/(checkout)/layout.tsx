import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ChevronDown from "@modules/common/icons/chevron-down"
import { STORE_NAME } from "@lib/store-name"

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative w-full bg-[var(--florist-ivory)] small:min-h-screen">
      <div className="h-[4.75rem] border-b border-[var(--florist-border)] bg-[var(--florist-porcelain)]">
        <nav className="content-container flex h-full items-center justify-between">
          <LocalizedClientLink
            href="/cart"
            className="florist-nav-link flex flex-1 basis-0 items-center gap-x-2"
            data-testid="back-to-cart-link"
          >
            <ChevronDown className="rotate-90" size={16} />
            <span className="hidden small:block">Back to cart</span>
            <span className="block small:hidden">Back</span>
          </LocalizedClientLink>
          <LocalizedClientLink href="/" className="florist-brand" data-testid="store-link">
            {STORE_NAME}
          </LocalizedClientLink>
          <div className="flex flex-1 basis-0 justify-end">
            <span className="hidden text-[0.7rem] uppercase tracking-[0.2em] text-[var(--florist-muted)] small:block">Secure checkout</span>
          </div>
        </nav>
      </div>
      <div className="relative" data-testid="checkout-container">{children}</div>
    </div>
  )
}
