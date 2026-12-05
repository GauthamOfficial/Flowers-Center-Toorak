"use client"

import { useActionState } from "react"
import { subscribeToNewsletter } from "@lib/data/newsletter"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function NewsletterForm() {
  const [feedback, submit, pending] = useActionState(subscribeToNewsletter, { ok: false, message: "" })
  return (
    <section className="mx-auto w-full max-w-xl py-9" aria-labelledby="newsletter-title">
      <h2 id="newsletter-title" className="florist-heading mb-5">Florist newsletter</h2>
      <form action={submit} className="space-y-4">
        <label className="grid gap-1">Email address
          <input name="email" type="email" autoComplete="email" required maxLength={254}
            className="h-11 w-full border border-ui-border-base px-3" />
        </label>
        <div className="hidden"><label>Website<input name="website" type="text" autoComplete="off" tabIndex={-1} /></label></div>
        <label className="flex items-start gap-2">
          <input name="consent" type="checkbox" value="yes" required className="mt-1" />
          <span>I agree to receive Flowers Center Toorak news and offers by email. See the{" "}
            <LocalizedClientLink href="/privacy" className="underline">privacy policy</LocalizedClientLink>.
          </span>
        </label>
        <button className="florist-action disabled:opacity-50" disabled={pending}>Request confirmation</button>
        {feedback.message && <p role={feedback.ok ? "status" : "alert"}>{feedback.message}</p>}
      </form>
    </section>
  )
}
