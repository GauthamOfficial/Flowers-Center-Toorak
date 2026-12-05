"use client"

import { useState, type FormEvent } from "react"
import { actOnNewsletterLink } from "@lib/data/newsletter"

export default function NewsletterLinkForm({ action }: { action: "confirm" | "unsubscribe" }) {
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState({ ok: false, message: "" })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await actOnNewsletterLink(action, window.location.hash.slice(1))
      setFeedback(result)
      if (result.ok) window.history.replaceState(null, "", window.location.pathname)
    } catch {
      setFeedback({ ok: false, message: "The request could not be completed. Try again." })
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {!feedback.ok && (
        <button className="florist-action disabled:opacity-50" disabled={pending}>
          {action === "confirm" ? "Confirm subscription" : "Unsubscribe"}
        </button>
      )}
      {feedback.message && <p role={feedback.ok ? "status" : "alert"}>{feedback.message}</p>}
    </form>
  )
}
