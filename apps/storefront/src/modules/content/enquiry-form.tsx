"use client"

import { useActionState } from "react"
import { sendFloristEnquiry } from "@lib/data/florist-enquiry"

export default function EnquiryForm({ handle }: { handle: string }) {
  const [state, action, pending] = useActionState(sendFloristEnquiry.bind(null, handle), {})
  const field = "min-h-11 border border-[var(--florist-border)] bg-[var(--florist-porcelain)] p-3"
  return (
    <form action={action} className="mx-auto my-14 grid max-w-xl gap-4 px-6">
      <h2 className="florist-heading">Enquire about this service</h2>
      {state.success ? <p role="status">{state.message}</p> : (
        <>
          <label className="grid gap-1">Name<input className={field} name="name" autoComplete="name" required maxLength={120} /></label>
          <label className="grid gap-1">Email<input className={field} type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          <label className="grid gap-1">Phone (optional)<input className={field} type="tel" name="phone" autoComplete="tel" maxLength={40} /></label>
          <label className="grid gap-1">Event date (optional)<input className={field} type="date" name="event_date" /></label>
          <label className="grid gap-1">Tell us about your plans<textarea className={field} name="message" required minLength={10} maxLength={3500} rows={5} /></label>
          <input name="website" className="hidden" type="text" tabIndex={-1} autoComplete="off" aria-hidden />
          <label className="flex items-start gap-2"><input name="consent" type="checkbox" value="yes" required /> The store can contact me about this enquiry.</label>
          {state.message && <p role="alert" className="text-red-800">{state.message}</p>}
          <button className="florist-action" disabled={pending}>{pending ? "Sending…" : "Send enquiry"}</button>
        </>
      )}
    </form>
  )
}
