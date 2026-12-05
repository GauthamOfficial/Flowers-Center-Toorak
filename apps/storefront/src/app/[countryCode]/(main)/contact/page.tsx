import { Metadata } from "next"

import { getSiteSettings } from "@lib/data/florist-content"
import { STORE_NAME } from "@lib/util/site"
import { PlaceholderNotice, PolicyPage } from "@modules/policies/templates"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: "Contact",
  description: `How to contact ${STORE_NAME}.`,
}

export default async function ContactPage() {
  const { contact, hours } = await getSiteSettings()
  const hasDetails = Boolean(contact.phone || contact.email || contact.address)

  return (
    <PolicyPage title="Contact">
      {!hasDetails && <PlaceholderNotice />}
      <p>
        Questions about an order, delivery or an event? Contact {STORE_NAME}{" "}
        and include your order number if you have one.
      </p>
      {hasDetails && (
        <address className="not-italic">
          {contact.phone && <p>Phone: <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a></p>}
          {contact.email && <p>Email: <a href={`mailto:${contact.email}`}>{contact.email}</a></p>}
          {contact.address && <p className="whitespace-pre-line">{contact.address}</p>}
          {contact.map_url && <p><a href={contact.map_url} target="_blank" rel="noopener noreferrer">Get directions</a></p>}
        </address>
      )}
      {hours.length > 0 && (
        <>
          <h2>Opening hours</h2>
          <dl>
            {hours.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </PolicyPage>
  )
}
