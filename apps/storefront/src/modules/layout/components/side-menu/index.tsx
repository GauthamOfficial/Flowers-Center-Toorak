"use client"

import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react"
import useToggleState from "@lib/hooks/use-toggle-state"
import { STORE_NAME } from "@lib/store-name"
import { Locale } from "@lib/data/locales"
import { ArrowRightMini, XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import { Fragment, useState } from "react"
import CountrySelect from "../country-select"
import LanguageSelect from "../language-select"

type MenuLink = { label: string; path: string }

type SideMenuProps = {
  regions: HttpTypes.StoreRegion[] | null
  locales: Locale[] | null
  currentLocale: string | null
  /** Top-level shop categories, shown under "Shop". */
  categories?: MenuLink[]
  /** Extra menu links managed in Admin site settings. */
  links?: MenuLink[]
}

const ease = "ease-[cubic-bezier(.22,.61,.36,1)]"

/** Mobile navigation: a drawer that slides in from the left over a dimmed page. */
const SideMenu = ({ regions, locales, currentLocale, categories = [], links = [] }: SideMenuProps) => {
  const [open, setOpen] = useState(false)
  const countryToggleState = useToggleState()
  const languageToggleState = useToggleState()
  const close = () => setOpen(false)

  const primary: MenuLink[] = [
    { label: "Home", path: "/" },
    { label: "Shop all", path: "/store" },
    ...links,
  ]

  return (
    <div className="flex h-full items-center">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="florist-nav-link flex h-full items-center gap-2.5"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="nav-menu-button"
      >
        <span aria-hidden="true" className="flex w-5 flex-col gap-[5px]">
          <span className="h-px w-full bg-current" />
          <span className="h-px w-3/4 bg-current" />
        </span>
        Menu
      </button>

      <Transition show={open} as={Fragment}>
        <Dialog onClose={close} className="relative z-[80]">
          <TransitionChild
            as={Fragment}
            enter={`transition-opacity duration-500 ${ease}`}
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave={`transition-opacity duration-300 ${ease}`}
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-[rgba(31,31,28,.45)] backdrop-blur-[2px]" aria-hidden="true" data-testid="side-menu-backdrop" />
          </TransitionChild>

          <div className="fixed inset-y-0 left-0 flex w-full max-w-[22rem] pr-10">
            <TransitionChild
              as={Fragment}
              enter={`transform transition duration-500 ${ease}`}
              enterFrom="-translate-x-full"
              enterTo="translate-x-0"
              leave={`transform transition duration-300 ${ease}`}
              leaveFrom="translate-x-0"
              leaveTo="-translate-x-full"
            >
              <DialogPanel
                className="flex h-full w-full flex-col overflow-y-auto bg-[var(--florist-porcelain)] shadow-[24px_0_60px_-30px_rgba(31,31,28,.45)]"
                data-testid="nav-menu-popup"
              >
                <div className="flex items-center justify-between border-b border-[var(--florist-border)] px-6 py-5">
                  <DialogTitle className="florist-brand !text-left !text-[1.35rem]">{STORE_NAME}</DialogTitle>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close menu"
                    className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[var(--florist-sand)]"
                    data-testid="close-menu-button"
                  >
                    <XMark />
                  </button>
                </div>

                <nav aria-label="Mobile navigation" className="flex-1 px-6 py-6">
                  <ul className="flex flex-col">
                    {primary.map((link) => (
                      <li key={`${link.path}:${link.label}`} className="border-b border-[var(--florist-border)]">
                        <LocalizedClientLink
                          href={link.path}
                          onClick={close}
                          className="group flex items-center justify-between py-4 font-serif text-[1.65rem] leading-tight"
                          data-testid={`${link.label.toLowerCase().replace(/\s+/g, "-")}-link`}
                        >
                          {link.label}
                          <ArrowRightMini className="text-[var(--florist-muted)] transition-transform duration-300 group-hover:translate-x-1" />
                        </LocalizedClientLink>
                      </li>
                    ))}
                  </ul>

                  {categories.length > 0 && (
                    <div className="mt-9">
                      <p className="florist-eyebrow">Shop by category</p>
                      <ul className="mt-4 flex flex-col gap-3">
                        {categories.map((category) => (
                          <li key={category.path}>
                            <LocalizedClientLink href={category.path} onClick={close} className="text-[1.02rem] font-light">
                              {category.label}
                            </LocalizedClientLink>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <ul className="mt-9 flex gap-6">
                    <li>
                      <LocalizedClientLink href="/account" onClick={close} className="florist-link" data-testid="account-link">
                        Account
                      </LocalizedClientLink>
                    </li>
                    <li>
                      <LocalizedClientLink href="/cart" onClick={close} className="florist-link" data-testid="cart-link">
                        Cart
                      </LocalizedClientLink>
                    </li>
                  </ul>
                </nav>

                <div className="flex flex-col gap-4 border-t border-[var(--florist-border)] bg-[var(--florist-ivory)] px-6 py-6 text-sm">
                  {!!locales?.length && (
                    <div className="flex items-center justify-between" onMouseEnter={languageToggleState.open} onMouseLeave={languageToggleState.close}>
                      <LanguageSelect toggleState={languageToggleState} locales={locales} currentLocale={currentLocale} />
                      <ArrowRightMini className={clx("transition-transform duration-150", languageToggleState.state ? "-rotate-90" : "")} />
                    </div>
                  )}
                  {regions && (
                    <div className="flex items-center justify-between" onMouseEnter={countryToggleState.open} onMouseLeave={countryToggleState.close}>
                      <CountrySelect toggleState={countryToggleState} regions={regions} />
                      <ArrowRightMini className={clx("transition-transform duration-150", countryToggleState.state ? "-rotate-90" : "")} />
                    </div>
                  )}
                  <p className="text-xs tracking-[0.08em] text-[var(--florist-muted)]">© {new Date().getFullYear()} {STORE_NAME}</p>
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </Dialog>
      </Transition>
    </div>
  )
}

export default SideMenu
