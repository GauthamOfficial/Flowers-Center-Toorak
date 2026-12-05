import { Suspense } from "react"

import { listLocales } from "@lib/data/locales"
import { STORE_NAME } from "@lib/store-name"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { getPublishedContent, getSiteSettings } from "@lib/data/florist-content"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import Search from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"

export default async function Nav() {
  const [regions, locales, currentLocale, categories, { collections }, home, settings] = await Promise.all([
    listRegions().then((regions: StoreRegion[]) => regions),
    listLocales(),
    getLocale(),
    listCategories({ fields: "id,handle,name,parent_category_id" }),
    listCollections({ fields: "id,handle,title" }),
    getPublishedContent("home"),
    getSiteSettings(),
  ])
  const departments = categories.filter((category) => !category.parent_category_id).slice(0, 8)
  const edits = collections.slice(0, 8)
  // The site-wide bar from Admin settings wins over an announcement block on the home page.
  const announcement = settings.announcement.enabled
    ? { body: settings.announcement.text, link: settings.announcement.link }
    : home?.document.blocks.find((block) => block.type === "announcement")
  const menuLinks = settings.header_links

  return (
    <div className="sticky top-0 inset-x-0 z-50 group">
      {announcement && (
        <div className="bg-[var(--florist-green)] px-4 py-2 text-center text-sm text-white">
          {announcement.body}
          {announcement.link && (
            <LocalizedClientLink href={announcement.link.path} className="ml-2 underline underline-offset-4">
              {announcement.link.label}
            </LocalizedClientLink>
          )}
        </div>
      )}
      <header className="florist-nav relative h-[4.5rem] mx-auto">
        <nav aria-label="Main navigation" className="content-container flex items-center justify-between w-full h-full gap-2 text-sm">
          <div className="flex-1 basis-0 h-full flex items-center">
            <div className="h-full small:hidden">
              <SideMenu regions={regions} locales={locales} currentLocale={currentLocale} links={menuLinks} />
            </div>
            <details className="hidden small:block group/shop">
              <summary className="cursor-pointer px-2 py-3 font-medium">Shop</summary>
              <div className="absolute left-0 right-0 top-full border-y border-[var(--florist-border)] bg-[var(--florist-ivory)]">
                <div className="content-container grid grid-cols-3 gap-10 py-8">
                  <LocalizedClientLink href="/store" className="font-medium underline underline-offset-4">Shop all</LocalizedClientLink>
                  {departments.length > 0 && (
                    <div>
                      <p className="font-semibold">Categories</p>
                      <ul className="mt-3 space-y-3">
                        {departments.map(({ id, handle, name }) => (
                          <li key={id}><LocalizedClientLink href={`/categories/${handle}`}>{name}</LocalizedClientLink></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {edits.length > 0 && (
                    <div>
                      <p className="font-semibold">Collections</p>
                      <ul className="mt-3 space-y-3">
                        {edits.map(({ id, handle, title }) => (
                          <li key={id}><LocalizedClientLink href={`/collections/${handle}`}>{title}</LocalizedClientLink></li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </details>
            {menuLinks.length > 0 && (
              <ul className="hidden small:flex items-center gap-x-5 pl-4">
                {menuLinks.map((link) => (
                  <li key={`${link.path}:${link.label}`}>
                    <LocalizedClientLink href={link.path} className="hover:underline underline-offset-4">{link.label}</LocalizedClientLink>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center h-full">
            <LocalizedClientLink
              href="/"
              className="florist-brand"
              data-testid="nav-store-link"
            >
              {STORE_NAME}
            </LocalizedClientLink>
          </div>

          <div className="flex items-center gap-x-2 sm:gap-x-6 h-full flex-1 basis-0 justify-end">
            <Search />
            <div className="hidden small:flex items-center gap-x-6 h-full">
              <LocalizedClientLink
                className="hover:text-ui-fg-base"
                href="/account"
                data-testid="nav-account-link"
              >
                Account
              </LocalizedClientLink>
            </div>
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="hover:text-ui-fg-base flex gap-2"
                  href="/cart"
                  data-testid="nav-cart-link"
                >
                  Cart (0)
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </nav>
      </header>
    </div>
  )
}
