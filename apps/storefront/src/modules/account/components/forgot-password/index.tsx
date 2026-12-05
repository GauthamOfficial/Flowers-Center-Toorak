"use client"

import { requestPasswordReset } from "@lib/data/customer"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import { useActionState } from "react"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const ForgotPassword = ({ setCurrentView }: Props) => {
  const [state, formAction] = useActionState(requestPasswordReset, null)

  return (
    <div className="max-w-sm w-full flex flex-col items-center" data-testid="forgot-password-page">
      <h1 className="florist-heading !text-[2.6rem] mb-4">Reset your password</h1>
      <p className="text-center text-base-regular text-ui-fg-base mb-8">
        Enter the email address you use to sign in and we will email you a link to choose a new password.
      </p>
      {state?.ok ? (
        <p role="status" className="w-full text-center text-base-regular bg-ui-bg-subtle border border-ui-border-base rounded-rounded p-4"
          data-testid="forgot-password-sent">
          {state.message}
        </p>
      ) : (
        <form className="w-full" action={formAction}>
          <Input label="Email" name="email" type="email" autoComplete="email" required data-testid="forgot-email-input" />
          {state && !state.ok && (
            <p role="alert" className="pt-2 text-rose-500 text-small-regular">{state.message}</p>
          )}
          <SubmitButton data-testid="forgot-password-button" className="w-full mt-6">
            Email me a reset link
          </SubmitButton>
        </form>
      )}
      <button type="button" onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)} className="underline text-small-regular mt-6">
        Back to sign in
      </button>
    </div>
  )
}

export default ForgotPassword
