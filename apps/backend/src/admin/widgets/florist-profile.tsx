import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Label, Text, Textarea } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { type FormEvent, useState } from "react"
import type { FloristProfileInput } from "../../modules/florist-catalogue/profile-input"

type ProfileResponse = { profile: FloristProfileInput | null }
type Variant = { id: string; title: string; sku?: string; product_id: string }

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: "same-origin", ...init })
  const body = await response.json()
  if (!response.ok) {
    throw new Error(body.message || "The request could not be completed.")
  }
  return body
}

const listFields = [
  ["flower_types", "Flower types"],
  ["occasions", "Occasions"],
  ["colours", "Colours"],
  ["curated_groups", "Merchandising groups"],
] as const

function ProfileForm({
  productId,
  profile,
  path,
}: {
  productId: string
  profile: FloristProfileInput | null
  path: string
}) {
  const [giftIds, setGiftIds] = useState(profile?.gift_variant_ids ?? [])
  const [sku, setSku] = useState("")
  const [variantLabels, setVariantLabels] = useState<Record<string, string>>({})
  const savedGiftIds = profile?.gift_variant_ids ?? []
  const savedGifts = useQuery({
    queryKey: ["florist-profile-gift-variants", savedGiftIds],
    enabled: savedGiftIds.length > 0,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ limit: "30", fields: "id,title,sku" })
      savedGiftIds.forEach((id) => params.append("id[]", id))
      const { variants } = await adminRequest<{ variants: Variant[] }>(
        `/admin/product-variants?${params}`,
        { signal }
      )
      return Object.fromEntries(variants.map((variant) => [
        variant.id,
        variant.sku ? `${variant.title} (${variant.sku})` : variant.title,
      ]))
    },
  })
  const giftLabel = (id: string) => variantLabels[id] ?? savedGifts.data?.[id] ?? id
  const save = useMutation({
    mutationFn: (input: FloristProfileInput) =>
      adminRequest<ProfileResponse>(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
  })
  const addGift = useMutation({
    mutationFn: async (value: string) => {
      const params = new URLSearchParams({
        sku: value,
        limit: "2",
        fields: "id,title,sku,product_id",
      })
      const { variants } = await adminRequest<{ variants: Variant[] }>(
        `/admin/product-variants?${params}`
      )
      if (variants.length !== 1 || variants[0].product_id === productId) {
        throw new Error("Enter the exact SKU of a variant from another product.")
      }
      return variants[0]
    },
    onSuccess: (variant) => {
      setVariantLabels((labels) => ({
        ...labels,
        [variant.id]: variant.sku ? `${variant.title} (${variant.sku})` : variant.title,
      }))
      setGiftIds((ids) => ids.includes(variant.id) ? ids : [...ids, variant.id])
      setSku("")
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? "").trim()
    const list = (name: string) => text(name).split(",").map((value) => value.trim()).filter(Boolean)
    const leadTime = text("lead_time_hours")

    save.mutate({
      flower_types: list("flower_types"),
      occasions: list("occasions"),
      colours: list("colours"),
      curated_groups: list("curated_groups"),
      care_instructions: text("care_instructions") || null,
      seasonal_substitution_notes: text("seasonal_substitution_notes") || null,
      lead_time_hours: leadTime ? Number(leadTime) : null,
      gift_variant_ids: giftIds,
      gift_only: form.has("gift_only"),
    })
  }

  return (
    <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
      <Text size="small">Separate multiple catalogue values with commas.</Text>
      <div className="grid gap-4 sm:grid-cols-2">
        {listFields.map(([name, label]) => (
          <div key={name} className="flex flex-col gap-1">
            <Label htmlFor={name}>{label}</Label>
            <Input id={name} name={name} defaultValue={profile?.[name].join(", ")} />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="care_instructions">Care instructions</Label>
        <Textarea id="care_instructions" name="care_instructions" maxLength={2000}
          defaultValue={profile?.care_instructions ?? ""} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="seasonal_substitution_notes">Seasonal substitution notes</Label>
        <Textarea id="seasonal_substitution_notes" name="seasonal_substitution_notes" maxLength={2000}
          defaultValue={profile?.seasonal_substitution_notes ?? ""} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="lead_time_hours">Preparation lead time (hours)</Label>
        <Input id="lead_time_hours" name="lead_time_hours" type="number" min={0} max={720} step={1}
          defaultValue={profile?.lead_time_hours ?? ""} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="gift_sku">Eligible gift variant SKU</Label>
        <div className="flex gap-2">
          <Input id="gift_sku" value={sku} onChange={(event) => setSku(event.target.value)} />
          <Button type="button" variant="secondary" isLoading={addGift.isPending}
            disabled={!sku.trim() || giftIds.length >= 30}
            onClick={() => addGift.mutate(sku.trim())}>
            Add
          </Button>
        </div>
        {addGift.error && <Text role="alert">{addGift.error.message}</Text>}
        {giftIds.length > 0 && (
          <ul className="flex flex-col gap-2">
            {giftIds.map((id) => (
              <li key={id} className="flex items-center justify-between gap-2">
                <Text size="small">{giftLabel(id)}</Text>
                <Button type="button" size="small" variant="secondary"
                  aria-label={`Remove ${giftLabel(id)}`}
                  onClick={() => setGiftIds((ids) => ids.filter((item) => item !== id))}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="gift_only" defaultChecked={profile?.gift_only ?? false} />
        Only sell this product as a linked gift
      </label>
      {save.error && <Text role="alert">{save.error.message}</Text>}
      {save.isSuccess && <Text role="status">Florist profile saved.</Text>}
      <div>
        <Button type="submit" isLoading={save.isPending} disabled={addGift.isPending}>
          Save florist profile
        </Button>
      </div>
    </form>
  )
}

const FloristProfileWidget = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const path = `/admin/products/${data.id}/florist-profile`
  const profile = useQuery({
    queryKey: ["florist-product-profile", data.id],
    queryFn: ({ signal }) => adminRequest<ProfileResponse>(path, { signal }),
    retry: false,
  })

  return (
    <Container>
      <Heading level="h2">Florist profile</Heading>
      {profile.isPending && <Text role="status">Loading florist profile…</Text>}
      {profile.error && (
        <div className="mt-2 flex flex-col items-start gap-2">
          <Text role="alert">{profile.error.message}</Text>
          <Button variant="secondary" onClick={() => void profile.refetch()}>Retry</Button>
        </div>
      )}
      {profile.data && (
        <ProfileForm key={data.id} productId={data.id} profile={profile.data.profile} path={path} />
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })

export default FloristProfileWidget
