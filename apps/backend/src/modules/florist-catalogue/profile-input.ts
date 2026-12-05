import { z } from "@medusajs/framework/zod"

const labels = z
  .array(z.string().trim().min(1).max(64))
  .max(24)
  .refine(
    (values) =>
      new Set(values.map((value) => value.toLocaleLowerCase("en-AU"))).size ===
      values.length,
    "Remove duplicate values."
  )

export const floristProfileInput = z.strictObject({
  flower_types: labels,
  occasions: labels,
  colours: labels,
  curated_groups: labels,
  care_instructions: z.string().trim().min(1).max(2000).nullable(),
  seasonal_substitution_notes: z.string().trim().min(1).max(2000).nullable(),
  lead_time_hours: z.number().int().min(0).max(720).nullable(),
  gift_only: z.boolean().optional(),
  gift_variant_ids: z
    .array(z.string().regex(/^variant_[a-z0-9]+$/i).max(64))
    .max(30)
    .refine((ids) => new Set(ids).size === ids.length, "Remove duplicate variants."),
})

export type FloristProfileInput = z.infer<typeof floristProfileInput>
