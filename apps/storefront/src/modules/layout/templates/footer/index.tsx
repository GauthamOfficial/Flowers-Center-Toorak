import { listCategories } from "@lib/data/categories";
import { listCollections } from "@lib/data/collections";
import { Text, clx } from "@modules/common/components/ui";

import LocalizedClientLink from "@modules/common/components/localized-client-link";
import { STORE_NAME } from "@lib/store-name"
import NewsletterForm from "@modules/layout/components/newsletter-form"
import { getSiteSettings, type SocialNetwork } from "@lib/data/florist-content"

const networkNames: Record<SocialNetwork, string> = {
  instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok",
  pinterest: "Pinterest", youtube: "YouTube", linkedin: "LinkedIn",
}

export default async function Footer() {
  const [{ collections }, productCategories, settings] = await Promise.all([
    listCollections({ fields: "id,handle,title" }),
    listCategories({
      fields:
        "id,name,handle,parent_category_id,category_children.id,category_children.name,category_children.handle",
    }),
    getSiteSettings(),
  ]);
  const { contact, hours, social } = settings;

  return (
    <footer className="border-t border-ui-border-base w-full">
      <div className="content-container flex flex-col w-full">
        {process.env.FLORIST_NEWSLETTER_ENABLED === "true" && <NewsletterForm />}
        <div className="flex flex-col gap-y-6 xsmall:flex-row items-start justify-between py-40">
          <div>
            <LocalizedClientLink
              href="/"
              className="txt-compact-xlarge-plus text-ui-fg-subtle hover:text-ui-fg-base uppercase"
            >
              {STORE_NAME}
            </LocalizedClientLink>
            {(contact.address || contact.phone || contact.email || hours.length > 0) && (
              <address className="mt-6 not-italic space-y-2 text-ui-fg-subtle txt-small max-w-xs">
                {contact.address && <p className="whitespace-pre-line">{contact.address}</p>}
                {contact.map_url && (
                  <p><a className="underline underline-offset-4 hover:text-ui-fg-base" href={contact.map_url} target="_blank" rel="noopener noreferrer">Get directions</a></p>
                )}
                {contact.phone && <p><a className="hover:text-ui-fg-base" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a></p>}
                {contact.email && <p><a className="hover:text-ui-fg-base" href={`mailto:${contact.email}`}>{contact.email}</a></p>}
                {hours.length > 0 && (
                  <dl className="pt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                    {hours.map((row) => (
                      <div key={row.label} className="contents">
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </address>
            )}
          </div>
          <div className="text-small-regular gap-10 md:gap-x-16 grid grid-cols-2 sm:grid-cols-3">
            {productCategories && productCategories?.length > 0 && (
              <div className="flex flex-col gap-y-2">
                <span className="txt-small-plus txt-ui-fg-base">
                  Categories
                </span>
                <ul
                  className="grid grid-cols-1 gap-2"
                  data-testid="footer-categories"
                >
                  {productCategories?.slice(0, 6).map((c) => {
                    if (c.parent_category_id) {
                      return;
                    }

                    const children =
                      c.category_children?.map((child) => ({
                        name: child.name,
                        handle: child.handle,
                        id: child.id,
                      })) || null;

                    return (
                      <li
                        className="flex flex-col gap-2 text-ui-fg-subtle txt-small"
                        key={c.id}
                      >
                        <LocalizedClientLink
                          className={clx(
                            "hover:text-ui-fg-base",
                            children && "txt-small-plus"
                          )}
                          href={`/categories/${c.handle}`}
                          data-testid="category-link"
                        >
                          {c.name}
                        </LocalizedClientLink>
                        {children && (
                          <ul className="grid grid-cols-1 ml-3 gap-2">
                            {children &&
                              children.map((child) => (
                                <li key={child.id}>
                                  <LocalizedClientLink
                                    className="hover:text-ui-fg-base"
                                    href={`/categories/${child.handle}`}
                                    data-testid="category-link"
                                  >
                                    {child.name}
                                  </LocalizedClientLink>
                                </li>
                              ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {collections && collections.length > 0 && (
              <div className="flex flex-col gap-y-2">
                <span className="txt-small-plus txt-ui-fg-base">
                  Collections
                </span>
                <ul
                  className={clx(
                    "grid grid-cols-1 gap-2 text-ui-fg-subtle txt-small",
                    {
                      "grid-cols-2": (collections?.length || 0) > 3,
                    }
                  )}
                >
                  {collections?.slice(0, 6).map((c) => (
                    <li key={c.id}>
                      <LocalizedClientLink
                        className="hover:text-ui-fg-base"
                        href={`/collections/${c.handle}`}
                      >
                        {c.title}
                      </LocalizedClientLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-col gap-y-2">
              <span className="txt-small-plus txt-ui-fg-base">
                Customer service
              </span>
              <ul className="grid grid-cols-1 gap-y-2 text-ui-fg-subtle txt-small">
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/shipping"
                  >
                    Shipping information
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/returns"
                  >
                    Return policy
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/terms"
                  >
                    Terms of service
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/privacy"
                  >
                    Privacy policy
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/contact"
                  >
                    Contact
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/search"
                  >
                    Search
                  </LocalizedClientLink>
                </li>
              </ul>
            </div>
            {settings.footer_columns.map((column) => (
              <div key={column.title} className="flex flex-col gap-y-2">
                <span className="txt-small-plus txt-ui-fg-base">{column.title}</span>
                <ul className="grid grid-cols-1 gap-y-2 text-ui-fg-subtle txt-small">
                  {column.links.map((link) => (
                    <li key={`${link.path}:${link.label}`}>
                      <LocalizedClientLink className="hover:text-ui-fg-base" href={link.path}>{link.label}</LocalizedClientLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4 w-full mb-16 sm:flex-row sm:items-start sm:justify-between text-ui-fg-muted">
          <div className="space-y-2">
            <Text className="txt-compact-small">
              © {new Date().getFullYear()} {STORE_NAME}
            </Text>
            {settings.footer_note && <Text className="txt-compact-small max-w-xl whitespace-pre-line">{settings.footer_note}</Text>}
          </div>
          {social.length > 0 && (
            <ul className="flex flex-wrap gap-4 txt-compact-small" aria-label="Social media">
              {social.map((item) => (
                <li key={item.url}>
                  <a className="hover:text-ui-fg-base underline underline-offset-4" href={item.url} target="_blank" rel="noopener noreferrer">
                    {networkNames[item.network]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
