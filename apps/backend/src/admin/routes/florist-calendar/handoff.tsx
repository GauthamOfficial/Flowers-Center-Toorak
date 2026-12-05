import { Button, Input, Text, Textarea } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useState, type FormEvent } from "react"
import { imageAccept, uploadSingleImage } from "../../lib/media"
import { adminRequest, stringField } from "../../lib/requests"

export type Handoff = {
  courier: string; driver?: string; reference?: string; tracking_url?: string; notes?: string
  handed_over_at: string
}
export type DeliveryProof = {
  received_by?: string; left_at?: string; photo_url?: string; notes?: string; delivered_at: string
}

const endpoint = "/admin/florist/fulfillment"
const time = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", dateStyle: "medium", timeStyle: "short" })

/** Shows recorded courier and delivery details. */
export const HandoffSummary = ({ handoff, proof }: { handoff?: Handoff | null; proof?: DeliveryProof | null }) => (
  <>
    {handoff && (
      <Text size="small">
        With {handoff.courier}{handoff.driver ? ` (${handoff.driver})` : ""} since {time(handoff.handed_over_at)}
        {handoff.reference ? ` · Ref ${handoff.reference}` : ""}
        {handoff.tracking_url && <> · <a className="underline" href={handoff.tracking_url} target="_blank" rel="noopener noreferrer">Tracking</a></>}
        {handoff.notes ? ` · ${handoff.notes}` : ""}
      </Text>
    )}
    {proof && (
      <Text size="small">
        Delivered {time(proof.delivered_at)}
        {proof.received_by ? ` · Received by ${proof.received_by}` : ""}
        {proof.left_at ? ` · Left at ${proof.left_at}` : ""}
        {proof.photo_url && <> · <a className="underline" href={proof.photo_url} target="_blank" rel="noopener noreferrer">Photo</a></>}
        {proof.notes ? ` · ${proof.notes}` : ""}
      </Text>
    )}
  </>
)

/** Forms for a ready booking: hand a delivery to a courier, then record delivery or collection. */
export const HandoffForms = ({ id, delivery, handoff, onDone }: {
  id: string; delivery: boolean; handoff?: Handoff | null; onDone: () => void
}) => {
  const [photo, setPhoto] = useState<File | null>(null)
  const save = useMutation({
    mutationFn: (body: object) => adminRequest(endpoint, body),
    onSuccess: onDone,
  })
  const deliver = useMutation({
    mutationFn: async (form: FormData) => {
      const photo_url = photo ? await uploadSingleImage(photo) : ""
      return adminRequest(endpoint, {
        action: "delivered", id,
        proof: {
          received_by: stringField(form, "received_by"), left_at: stringField(form, "left_at"),
          notes: stringField(form, "notes"), photo_url,
        },
      })
    },
    onSuccess: onDone,
  })
  const submitHandoff = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({
      action: "handoff", id,
      handoff: {
        courier: stringField(form, "courier"), driver: stringField(form, "driver"),
        reference: stringField(form, "reference"), tracking_url: stringField(form, "tracking_url"),
        notes: stringField(form, "notes"),
      },
    })
  }
  const submitDelivery = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    deliver.mutate(new FormData(event.currentTarget))
  }

  return (
    <div className="space-y-2 print:hidden">
      {delivery && (
        <details>
          <summary className="cursor-pointer text-sm underline">{handoff ? "Correct courier handoff" : "Record courier handoff"}</summary>
          <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={submitHandoff}>
            <label className="grid gap-1">Courier or driver company<Input name="courier" required maxLength={80} defaultValue={handoff?.courier} placeholder="In-house driver" /></label>
            <label className="grid gap-1">Driver name (optional)<Input name="driver" maxLength={80} defaultValue={handoff?.driver} /></label>
            <label className="grid gap-1">Booking reference (optional)<Input name="reference" maxLength={120} defaultValue={handoff?.reference} /></label>
            <label className="grid gap-1">Tracking link (https, optional)<Input name="tracking_url" type="url" maxLength={400} defaultValue={handoff?.tracking_url} /></label>
            <label className="grid gap-1 sm:col-span-2">Notes (optional)<Textarea name="notes" rows={2} maxLength={500} defaultValue={handoff?.notes} /></label>
            <Button type="submit" variant="secondary" isLoading={save.isPending} className="justify-self-start">Save handoff</Button>
          </form>
        </details>
      )}
      <details>
        <summary className="cursor-pointer text-sm underline">{delivery ? "Record delivery" : "Record collection"}</summary>
        <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={submitDelivery}>
          <label className="grid gap-1">{delivery ? "Received by" : "Collected by"}<Input name="received_by" maxLength={80} /></label>
          {delivery && <label className="grid gap-1">Or left at (safe drop)<Input name="left_at" maxLength={120} placeholder="Front porch, behind planter" /></label>}
          <label className="grid gap-1 sm:col-span-2">Photo (optional, saved as WebP)
            <input type="file" accept={imageAccept} onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} />
          </label>
          <label className="grid gap-1 sm:col-span-2">Notes (optional)<Textarea name="notes" rows={2} maxLength={500} /></label>
          <Text size="small" className="sm:col-span-2 text-ui-fg-subtle">Saving marks the order fulfilled and sends the customer the completion email.</Text>
          <Button type="submit" isLoading={deliver.isPending} className="justify-self-start">Save and mark fulfilled</Button>
        </form>
      </details>
      {(save.error || deliver.error) && <Text role="alert">{(save.error ?? deliver.error)?.message}</Text>}
    </div>
  )
}
