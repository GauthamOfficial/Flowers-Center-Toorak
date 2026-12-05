import { z } from "@medusajs/framework/zod"

export const deliveryDetails = z.strictObject({
  access_instructions: z.string().trim().min(1).max(400).nullable(),
  preferred_timing: z.string().trim().min(1).max(120).nullable(),
  safe_drop: z.boolean(),
})

export type DeliveryDetails = z.infer<typeof deliveryDetails>
