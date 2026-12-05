import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { getSiteSettings, type SocialNetwork } from "@lib/data/florist-content"
import { STORE_NAME } from "@lib/store-name"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import NewsletterForm from "@modules/layout/components/newsletter-form"

const networkNames: Record<SocialNetwork, string> = {
  instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok",
  pinterest: "Pinterest", youtube: "YouTube", linkedin: "LinkedIn",
}

const serviceLinks = [
  { label: "Delivery information", path: "/shipping" },
  { label: "Returns and refunds", path: "/returns" },
  { label: "Terms of service", path: "/terms" },
  { label: "Privacy policy", path: "/privacy" },
  { label: "Contact us", path: "/contact" },
]

type Column = { title: string; links: { label: string; path: string }[] }

const FooterColumn = ({ column }: { column: Column }) => (
  <div className="flex flex-col gap-5">
    <p className="florist-footer-heading">{column.title}</p>
    <ul className="flex flex-col gap-3 text-[0.95rem] font-light">
      {column.links.map((link) => (
        <li key={`${link.path}:${link.label}`}>
          <LocalizedClientLink href={link.path} className="transition-colors">{link.label}</LocalizedClientLink>
        </li>
      ))}
    </ul>
  </div>
)

export default async function Footer() {
  const [{ collections }, categories, settings] = await Promise.all([
    listCollections({ fields: "id,handle,title" }),
    listCategories({ fields: "id,name,handle,parent_category_id" }),
    getSiteSettings(),
  ])
  const { contact, hours, social } = settings

  const columns: Column[] = [
    {
      title: "Shop",
      links: [
        { label: "Shop all", path: "/store" },
        ...categories.filter((category) => !category.parent_category_id).slice(0, 5)
          .map((category) => ({ label: category.name, path: `/categories/${category.handle}` })),
        ...collections.slice(0, 3).map((collection) => ({ label: collection.title, path: `/collections/${collection.handle}` })),
      ],
    },
    { title: "Help", links: serviceLinks },
    ...settings.footer_columns,
  ]

  return (
    <footer className="w-full">
      {process.env.FLORIST_NEWSLETTER_ENABLED === "true" && (
        <div className="border-t border-[var(--florist-border)] bg-[var(--florist-blush)]">
          <div className="content-container">
            <NewsletterForm />
          </div>
        </div>
      )}
      <div className="florist-footer">
        <div className="content-container grid gap-14 py-20 small:grid-cols-12 small:gap-10">
          <div className="flex flex-col gap-6 small:col-span-4">
            <LocalizedClientLink href="/" className="florist-brand">{STORE_NAME}</LocalizedClientLink>
            <p className="max-w-xs font-light leading-relaxed">
              Seasonal flowers arranged by hand, for every occasion worth marking.
            </p>
            {(contact.address || contact.phone || contact.email) && (
              <address className="not-italic flex flex-col gap-1.5 font-light">
                {contact.address && <p className="whitespace-pre-line">{contact.address}</p>}
                {contact.phone && <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a>}
                {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
                {contact.map_url && (
                  <a href={contact.map_url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Get directions</a>
                )}
              </address>
            )}
          </div>
          <div className="grid grid-cols-2 gap-10 small:col-span-8 small:grid-cols-4">
            {columns.map((column) => <FooterColumn key={column.title} column={column} />)}
            {hours.length > 0 && (
              <div className="flex flex-col gap-5">
                <p className="florist-footer-heading">Opening hours</p>
                <dl className="flex flex-col gap-2 text-[0.95rem] font-light">
                  {hours.map((row) => (
                    <div key={row.label}>
                      <dt>{row.label}</dt>
                      <dd className="text-[rgba(250,247,242,.6)]">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
        <div className="border-t border-[rgba(250,247,242,.14)]">
          <div className="content-container flex flex-col gap-4 py-7 text-xs tracking-[0.08em] text-[rgba(250,247,242,.6)] small:flex-row small:items-center small:justify-between">
            <div className="flex flex-col gap-1">
              <p>© {new Date().getFullYear()} {STORE_NAME}. All rights reserved.</p>
              {settings.footer_note && <p className="max-w-xl whitespace-pre-line">{settings.footer_note}</p>}
            </div>
            {social.length > 0 && (
              <ul className="flex flex-wrap gap-6 uppercase tracking-[0.2em]" aria-label="Social media">
                {social.map((item) => (
                  <li key={item.url}>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">{networkNames[item.network]}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}
