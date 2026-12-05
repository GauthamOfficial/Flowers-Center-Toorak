"use client"

import { useActionState } from "react"
import { subscribeToNewsletter } from "@lib/data/newsletter"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function NewsletterForm() {
  const [feedback, submit, pending] = useActionState(subscribeToNewsletter, { ok: false, message: "" })
  return (
    <section className="grid gap-8 py-16 small:grid-cols-2 small:items-center small:gap-16" aria-labelledby="newsletter-title">
      <div className="flex flex-col gap-4">
        <p className="florist-eyebrow">Newsletter</p>
        <h2 id="newsletter-title" className="florist-heading">Seasonal notes from <em>the studio</em></h2>
        <p className="florist-intro">New arrivals, seasonal stems and occasional offers. Never more than once a month.</p>
      </div>
      <form action={submit} className="space-y-4">
        <label className="grid gap-1">Email address
          <input name="email" type="email" autoComplete="email" required maxLength={254}
            className="h-12 w-full border border-[var(--florist-border)] bg-[var(--florist-porcelain)] px-4" />
        </label>
        <div className="hidden"><label>Website<input name="website" type="text" autoComplete="off" tabIndex={-1} /></label></div>
        <label className="flex items-start gap-2 text-sm text-[var(--florist-muted)]">
          <input name="consent" type="checkbox" value="yes" required className="mt-1" />
          <span>I agree to receive Flowers Center Toorak news and offers by email. See the{" "}
            <LocalizedClientLink href="/privacy" className="underline">privacy policy</LocalizedClientLink>.
          </span>
        </label>
        <button className="florist-action disabled:opacity-50" disabled={pending}>Subscribe</button>
        {feedback.message && <p role={feedback.ok ? "status" : "alert"}>{feedback.message}</p>}
      </form>
    </section>
  )
}
