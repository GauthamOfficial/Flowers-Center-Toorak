import type { Metadata } from "next"
import ResetPasswordForm from "@modules/account/components/reset-password"

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default function ResetPasswordPage() {
  return (
    <section className="content-container max-w-md space-y-5 py-16">
      <h1 className="florist-heading">Choose a new password</h1>
      <ResetPasswordForm />
    </section>
  )
}
