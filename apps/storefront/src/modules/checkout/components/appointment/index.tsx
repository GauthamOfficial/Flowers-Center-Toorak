"use client"

import { useState, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { findFloristSlots, reserveFloristSlot } from "@lib/data/florist-checkout"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"

export default function Appointment({
  method, postcode, suburb, locationId, termsVersion, shippingOptionId,
}: {
  method: "delivery" | "pickup"
  postcode?: string
  suburb?: string
  locationId?: string
  termsVersion: string
  shippingOptionId: string
}) {
  const current = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const [date, setDate] = useState("")
  const [checkedDate, setCheckedDate] = useState("")
  const [slot, setSlot] = useState("")
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof findFloristSlots>>["quote"]>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const request = { method, date, postcode, suburb, location_id: locationId }

  if (current.get("step") !== "appointment") {
    return null
  }

  async function check() {
    setBusy(true)
    try {
      const result = await findFloristSlots(request, shippingOptionId)
      setCheckedDate(date)
      setQuote(result.quote)
      setSlot("")
      setError(result.error ?? "")
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (form.get("accepted") !== "yes" || !quote || !slot || date !== checkedDate) {
      return
    }
    setBusy(true)
    setError("")
    try {
      const message = String(form.get("gift_message") ?? "").trim()
      const accessInstructions = String(form.get("access_instructions") ?? "").trim()
      const preferredTiming = String(form.get("preferred_timing") ?? "").trim()
      const safeDrop = form.get("safe_drop") === "yes"
      const result = await reserveFloristSlot({
        request, slot, shipping_option_id: shippingOptionId, review_token: quote.review_token,
        terms_version: termsVersion, gift_message: message || null,
        anonymous_gift: form.get("anonymous") === "yes",
        delivery_details: method === "delivery" && (accessInstructions || preferredTiming || safeDrop)
          ? { access_instructions: accessInstructions || null, preferred_timing: preferredTiming || null, safe_drop: safeDrop }
          : null,
      })
      if (result.error) {
        setQuote(null)
        setSlot("")
        setError(result.error)
        return
      }
      router.push(`${pathname}?step=payment`, { scroll: false })
    } finally {
      setBusy(false)
    }
  }

  const field = "min-h-11 border border-[var(--florist-border)] bg-[var(--florist-porcelain)] px-3 py-2"
  return (
    <form onSubmit={submit} className="florist-panel space-y-4">
      <h2 className="font-serif text-3xl">{method === "pickup" ? "Pickup appointment" : "Delivery window"}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">Date in Melbourne
          <input className={field} type="date" required value={date} disabled={busy}
            onChange={(event) => { setDate(event.target.value); setSlot(""); setQuote(null); setError("") }} />
        </label>
        <button type="button" className={field} onClick={() => void check()} disabled={!date || busy}>
          Check times
        </button>
      </div>
      {quote && checkedDate === date && (
        <div className="space-y-3">
          <p role="status">{method === "pickup" ? "Pickup" : "Delivery"} fee{" "}
            {convertToLocale({ amount: quote.fee_cents / 100, currency_code: "aud" })}
          </p>
          <label className="grid max-w-sm gap-1">Available time
            <select className={field} value={slot} required onChange={(event) => setSlot(event.target.value)}>
              <option value="">Choose a time</option>
              {quote.slots.map((time) => <option key={time} value={time}>{time}</option>)}
            </select>
          </label>
        </div>
      )}
      <label className="grid gap-1">Gift card message <span className="text-sm">(optional, up to 250 characters)</span>
        <textarea className={field} name="gift_message" maxLength={250} rows={3} />
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="anonymous" value="yes" /> Keep the sender’s name off the gift card
      </label>
      {method === "delivery" && (
        <fieldset className="space-y-3">
          <legend className="mb-2 font-medium">Delivery instructions</legend>
          <label className="grid gap-1">Access or reception instructions (optional)
            <textarea className={field} name="access_instructions" maxLength={400} rows={2} />
          </label>
          <label className="grid gap-1">Preferred timing (optional)
            <input className={field} name="preferred_timing" maxLength={120} />
            <span className="text-sm">We’ll consider your request. Arrival times may vary.</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="safe_drop" value="yes" /> Allow the florist to leave the flowers in a safe place
          </label>
        </fieldset>
      )}
      <label className="flex flex-wrap items-center gap-2">
        <input type="checkbox" name="accepted" value="yes" required /> I accept the
        <LocalizedClientLink href="/terms" target="_blank" className="underline">store terms</LocalizedClientLink>
      </label>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <button className="florist-action disabled:opacity-50" disabled={busy || !slot || !termsVersion}>
        {busy ? "Checking…" : "Continue to payment"}
      </button>
    </form>
  )
}
