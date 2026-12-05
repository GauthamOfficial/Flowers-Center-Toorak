import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { FLORIST_CATALOGUE_MODULE } from "../../../../../modules/florist-catalogue"
import type { FloristProfileInput } from "../../../../../modules/florist-catalogue/profile-input"
import type FloristCatalogueService from "../../../../../modules/florist-catalogue/service"
import { saveFloristProfileWorkflow } from "../../../../../workflows/save-florist-profile"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { id: req.params.id },
  })
  if (!products.length) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found.")
  }

  const catalogue = req.scope.resolve<FloristCatalogueService>(
    FLORIST_CATALOGUE_MODULE
  )
  const [profile] = await catalogue.listFloristProductProfiles({
    product_id: req.params.id,
  })
  res.json({ profile: profile ?? null })
}

export const POST = async (
  req: AuthenticatedMedusaRequest<FloristProfileInput>,
  res: MedusaResponse
) => {
  const { result } = await saveFloristProfileWorkflow(req.scope).run({
    input: { product_id: req.params.id, profile: req.validatedBody, actor_id: req.auth_context.actor_id },
  })
  res.json({ profile: result })
}
