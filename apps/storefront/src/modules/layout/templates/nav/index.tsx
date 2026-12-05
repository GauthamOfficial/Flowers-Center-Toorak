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
        <div className="florist-announcement px-4 py-2.5 text-center">
          {announcement.body}
          {announcement.link && (
            <LocalizedClientLink href={announcement.link.path} className="ml-2 underline underline-offset-4">
              {announcement.link.label}
            </LocalizedClientLink>
          )}
        </div>
      )}
      <header className="florist-nav relative h-[4.75rem] small:h-[5.25rem] mx-auto">
        <nav aria-label="Main navigation" className="content-container flex items-center justify-between w-full h-full gap-2 text-sm">
          <div className="flex-1 basis-0 h-full flex items-center">
            <div className="h-full small:hidden">
              <SideMenu regions={regions} locales={locales} currentLocale={currentLocale} links={menuLinks}
                categories={departments.map(({ handle, name }) => ({ label: name, path: `/categories/${handle}` }))} />
            </div>
            <details className="hidden small:block group/shop">
              <summary className="florist-nav-link cursor-pointer py-3">Shop</summary>
              <div className="absolute left-0 right-0 top-full border-y border-[var(--florist-border)] bg-[var(--florist-porcelain)] shadow-[0_30px_60px_-40px_rgba(31,31,28,.4)]">
                <div className="content-container grid grid-cols-4 gap-10 py-12">
                  <div className="flex flex-col gap-4">
                    <p className="florist-eyebrow">Shop</p>
                    <p className="florist-title max-w-[16ch]">Flowers and gifts, arranged by hand</p>
                    <LocalizedClientLink href="/store" className="florist-link self-start">Shop all</LocalizedClientLink>
                  </div>
                  {departments.length > 0 && (
                    <div>
                      <p className="florist-footer-heading !text-[var(--florist-muted)]">Categories</p>
                      <ul className="mt-5 space-y-3 florist-title !text-lg">
                        {departments.map(({ id, handle, name }) => (
                          <li key={id}><LocalizedClientLink href={`/categories/${handle}`}>{name}</LocalizedClientLink></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {edits.length > 0 && (
                    <div>
                      <p className="florist-footer-heading !text-[var(--florist-muted)]">Collections</p>
                      <ul className="mt-5 space-y-3 florist-title !text-lg">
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
              <ul className="hidden small:flex items-center gap-x-7 pl-7">
                {menuLinks.map((link) => (
                  <li key={`${link.path}:${link.label}`}>
                    <LocalizedClientLink href={link.path} className="florist-nav-link">{link.label}</LocalizedClientLink>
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
              <span className="florist-brand-sub hidden small:block">Florist · Melbourne</span>
            </LocalizedClientLink>
          </div>

          <div className="flex items-center gap-x-3 sm:gap-x-8 h-full flex-1 basis-0 justify-end">
            <Search />
            <div className="hidden small:flex items-center gap-x-6 h-full">
              <LocalizedClientLink
                className="florist-nav-link"
                href="/account"
                data-testid="nav-account-link"
              >
                Account
              </LocalizedClientLink>
            </div>
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="florist-nav-link inline-flex items-center gap-2"
                  href="/cart"
                  data-testid="nav-cart-link"
                >
                  <span className="hidden small:inline">Cart</span> <span className="florist-cart-count">0</span>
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
