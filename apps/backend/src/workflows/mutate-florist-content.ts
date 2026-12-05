import type { ILockingModule } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { contentService } from "../modules/florist-content/documents"
import { contentDocument, type ContentMutation } from "../modules/florist-content/schema"
import { recordAudit } from "../modules/florist-audit/record"

type Input = { handle: string; actor_id: string; mutation: ContentMutation }

const persistFloristContentStep = createStep("persist-florist-content", async (
  { handle, actor_id, mutation }: Input, { container }
) => {
  const locking = container.resolve<ILockingModule>(Modules.LOCKING)
  const service = contentService(container)
  const result = await locking.execute(`florist-content:${handle}`, async () => {
    const [existing] = await service.listFloristPages({ handle })
    if (mutation.action === "save") {
      if ((existing?.draft_id ?? null) !== mutation.expected) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "Another editor saved a newer draft. Reload and try again.")
      }
      const document = contentDocument.parse(mutation.document)
      if ((handle === "home") !== (document.kind === "home")) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "The home page must use the home page type.")
      }
      const page = existing ?? await service.createFloristPages({ handle })
      const revision = await service.createFloristPageRevisions({
        page_id: page.id, document, created_by: actor_id,
      })
      return service.updateFloristPages({ id: page.id, draft_id: revision.id })
    }
    if (!existing) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Page not found.")
    }
    if (mutation.action === "unpublish") {
      return service.updateFloristPages({
        id: existing.id, published_id: null, published_at: null, published_by: actor_id,
      })
    }
    const [revision] = await service.listFloristPageRevisions({
      id: mutation.revision, page_id: existing.id,
    })
    if (!revision) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Page revision not found.")
    }
    return service.updateFloristPages({
      id: existing.id, published_id: revision.id, published_at: new Date(), published_by: actor_id,
    })
  })
  await recordAudit(container, {
    actor_id, entity: "florist_page", entity_id: result.id,
    action: mutation.action === "save" ? "content.draft_saved"
      : mutation.action === "publish" ? "content.published" : "content.unpublished",
    after: { handle, draft_id: result.draft_id, published_id: result.published_id },
  })
  return new StepResponse(result)
})

export const mutateFloristContentWorkflow = createWorkflow(
  "mutate-florist-content",
  (input: Input) => new WorkflowResponse(persistFloristContentStep(input))
)
