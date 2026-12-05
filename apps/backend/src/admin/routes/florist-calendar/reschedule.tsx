import { Button, Input, Text } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import type { FormEvent } from "react"
import { adminRequest, stringField } from "../../lib/requests"

type Result = { result: { fee_cents: number; paid_fee_cents: number | null } }

const reasons: Record<string, string> = {
  CAPACITY_FULL: "That date or time is fully booked.",
  DATE_UNAVAILABLE: "The service does not operate at that date or time, or it is outside the booking window.",
  CUTOFF_PASSED: "Today's cutoff has passed for that service.",
}
const aud = (cents: number) => new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(cents / 100)

export const Reschedule = ({ id, onDone }: { id: string; onDone: () => void }) => {
  const move = useMutation({
    mutationFn: (body: object) => adminRequest<Result>("/admin/florist/fulfillment", body),
    onSuccess: onDone,
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    move.mutate({
      action: "reschedule", id,
      date: stringField(form, "date"), slot: stringField(form, "slot"),
      reason: stringField(form, "reason"), customer_agreed: form.has("customer_agreed"),
    })
  }
  const result = move.data?.result
  return (
    <details className="print:hidden">
      <summary className="cursor-pointer text-sm underline">Reschedule with the customer's agreement</summary>
      <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={submit}>
        <label className="grid gap-1">New Melbourne date<Input name="date" type="date" required /></label>
        <label className="grid gap-1">New time (HH:MM)<Input name="slot" pattern="(?:[01]\d|2[0-3]):[0-5]\d" placeholder="10:00" required /></label>
        <label className="grid gap-1 sm:col-span-2">
          Customer agreement and reason
          <Input name="reason" minLength={10} maxLength={240} placeholder="Customer asked by phone on 4 Dec to move delivery." required />
        </label>
        <label className="flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" name="customer_agreed" required /> The customer agreed to this change
        </label>
        <Text size="small" className="sm:col-span-2">
          Capacity and opening hours are checked before saving. The paid delivery fee is not changed; use a native order
          edit if an extra charge has been agreed. The customer is emailed when the sender is enabled.
        </Text>
        <Button className="justify-self-start" type="submit" variant="secondary" isLoading={move.isPending}>
          Check capacity and reschedule
        </Button>
        {move.error && <Text className="sm:col-span-2" role="alert">{reasons[move.error.message] ?? move.error.message}</Text>}
        {result && (
          <Text className="sm:col-span-2" role="status">
            Rescheduled.{result.paid_fee_cents !== null && result.fee_cents !== result.paid_fee_cents &&
              ` The fee for the new date would be ${aud(result.fee_cents)}; the customer paid ${aud(result.paid_fee_cents)}.`}
          </Text>
        )}
      </form>
    </details>
  )
}
