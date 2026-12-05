import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { contentService } from "../../../../../modules/florist-content/documents"
import { contentHandle, contentMutation } from "../../../../../modules/florist-content/schema"
import { mutateFloristContentWorkflow } from "../../../../../workflows/mutate-florist-content"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const handle = contentHandle.safeParse(req.params.handle)
  if (!handle.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter a valid page handle.")
  }
  const service = contentService(req.scope)
  const [page] = await service.listFloristPages({ handle: handle.data })
  const revisions = page ? await service.listFloristPageRevisions(
    { page_id: page.id }, { take: 20, order: { created_at: "DESC" } }
  ) : []
  res.setHeader("Cache-Control", "no-store")
  res.json({ page: page ?? null, revisions })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const handle = contentHandle.safeParse(req.params.handle)
  const mutation = contentMutation.safeParse(req.body)
  if (!handle.success || !mutation.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Check the page handle and content fields.")
  }
  const { result } = await mutateFloristContentWorkflow(req.scope).run({
    input: { handle: handle.data, actor_id: req.auth_context.actor_id, mutation: mutation.data },
  })
  res.json({ page: result })
}
