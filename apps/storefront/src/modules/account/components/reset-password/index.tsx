"use client"

import { completePasswordReset, type PasswordResetState } from "@lib/data/customer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Input from "@modules/common/components/input"
import { useEffect, useState, type FormEvent } from "react"

/**
 * The token arrives after `#` in the email link, so it never reaches a server
 * log. It is read once, removed from the address bar, and sent only with the form.
 */
export default function ResetPasswordForm() {
  const [token, setToken] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<PasswordResetState>(null)

  useEffect(() => {
    const value = decodeURIComponent(window.location.hash.slice(1))
    window.history.replaceState(null, "", window.location.pathname)
    // Reading the address bar is only possible after the page has loaded.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(value)
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    try {
      setResult(await completePasswordReset(token ?? "", String(form.get("password") ?? ""), String(form.get("confirmation") ?? "")))
    } catch {
      setResult({ ok: false, message: "The request could not be completed. Try again." })
    } finally {
      setPending(false)
    }
  }

  if (token === null) {
    return <p role="status">Loading…</p>
  }
  if (result?.ok) {
    return (
      <div className="space-y-5">
        <p role="status" data-testid="reset-password-done">{result.message}</p>
        <LocalizedClientLink href="/account" className="florist-action">Sign in</LocalizedClientLink>
      </div>
    )
  }
  if (!token) {
    return (
      <div className="space-y-5">
        <p role="alert">This link is incomplete. Open the link from your email again, or request a new one.</p>
        <LocalizedClientLink href="/account" className="underline underline-offset-4">Back to sign in</LocalizedClientLink>
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="reset-password-form">
      <Input label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <Input label="Repeat new password" name="confirmation" type="password" autoComplete="new-password" minLength={8} required />
      <p className="text-small-regular text-ui-fg-subtle">Use at least 8 characters. The link works for 15 minutes.</p>
      {result && !result.ok && (
        <p role="alert" className="text-rose-500 text-small-regular">
          {result.message}{" "}
          <LocalizedClientLink href="/account" className="underline">Request a new link</LocalizedClientLink>
        </p>
      )}
      <button className="florist-action disabled:opacity-50" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  )
}
