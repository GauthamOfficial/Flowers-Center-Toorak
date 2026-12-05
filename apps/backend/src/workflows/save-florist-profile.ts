import type { ILockingModule } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { FLORIST_CATALOGUE_MODULE } from "../modules/florist-catalogue"
import {
  floristProfileInput,
  type FloristProfileInput,
} from "../modules/florist-catalogue/profile-input"
import type FloristCatalogueService from "../modules/florist-catalogue/service"
import { recordAudit } from "../modules/florist-audit/record"

type SaveFloristProfileInput = {
  product_id: string
  profile: FloristProfileInput
  actor_id?: string
}

const persistFloristProfileStep = createStep(
  "persist-florist-profile",
  async ({ product_id, profile, actor_id }: SaveFloristProfileInput, { container }) => {
    const values = floristProfileInput.parse(profile)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id"],
      filters: { id: product_id },
    })
    if (!products.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found.")
    }

    if (values.gift_variant_ids.length) {
      const { data: variants } = await query.graph({
        entity: "product_variant",
        fields: ["id", "product_id"],
        filters: { id: values.gift_variant_ids },
      })
      if (
        variants.length !== values.gift_variant_ids.length ||
        variants.some((variant) => variant.product_id === product_id)
      ) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Select existing gift variants from other products."
        )
      }
    }

    const catalogue = container.resolve<FloristCatalogueService>(
      FLORIST_CATALOGUE_MODULE
    )
    const locking = container.resolve<ILockingModule>(Modules.LOCKING)
    const { saved, existing } = await locking.execute(`florist-profile:${product_id}`, async () => {
      const [existing] = await catalogue.listFloristProductProfiles({ product_id })
      const saved = existing
        ? await catalogue.updateFloristProductProfiles({ id: existing.id, ...values })
        : await catalogue.createFloristProductProfiles({ product_id, ...values })
      return { saved, existing: existing ?? null }
    })
    if (actor_id) {
      await recordAudit(container, {
        actor_id, action: existing ? "product_profile.updated" : "product_profile.created",
        entity: "product", entity_id: product_id, before: existing, after: saved,
      })
    }
    return new StepResponse(saved)
  }
)

export const saveFloristProfileWorkflow = createWorkflow(
  "save-florist-profile",
  (input: SaveFloristProfileInput) => {
    const profile = persistFloristProfileStep(input)
    const data = transform({ profile }, ({ profile: saved }) => ({ id: saved.product_id }))
    emitEventStep({ eventName: "florist-product-profile.updated", data })
    return new WorkflowResponse(profile)
  }
)
