import { addToCartWorkflow, createCartWorkflow } from "@medusajs/medusa/core-flows"
import { requireStandaloneAvailability } from "../modules/florist-catalogue/gift-groups"

createCartWorkflow.hooks.validate(async ({ input }, { container }) => {
  await requireStandaloneAvailability(container, input.items ?? [])
})

addToCartWorkflow.hooks.validate(async ({ input }, { container }) => {
  await requireStandaloneAvailability(container, input.items ?? [])
})
