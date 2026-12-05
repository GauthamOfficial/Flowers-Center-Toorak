import type { ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { contentService } from "./documents"

// Internal storefront paths only, without the country prefix, query or fragment.
// Rejecting schemes and protocol-relative paths prevents open redirects.
export const redirectPath = z.string().trim().toLowerCase().max(200)
  .regex(/^(?:\/[a-z0-9][a-z0-9._~-]*)+$/, "Use a path such as /products/rose-bouquet.")
  .refine((path) => !path.split("/").some((part) => part === "." || part === ".."), "Use a path such as /products/rose-bouquet.")

export type RedirectRow = { id: string; source_path: string; target_path: string; enabled: boolean }

export type RedirectPlan =
  | { ok: false; reason: "SAME_PATH" | "REDIRECT_LOOP" }
  | { ok: true; target: string; retarget: { id: string; target_path: string }[]; disable: string[] }

/**
 * Plans a redirect so that every enabled redirect resolves in a single hop.
 * A target that is itself redirected is followed, and existing redirects that
 * pointed at the new source are re-pointed at the final target.
 */
export function planRedirect(rows: RedirectRow[], source: string, target: string): RedirectPlan {
  if (source === target) return { ok: false, reason: "SAME_PATH" }
  const active = rows.filter((row) => row.enabled && row.source_path !== source)
  // A redirect from the target back to this source is superseded, not followed.
  const resolved = active.find((row) => row.source_path === target && row.target_path !== source)?.target_path ?? target
  if (resolved === source) return { ok: false, reason: "REDIRECT_LOOP" }
  const retarget: { id: string; target_path: string }[] = []
  const disable: string[] = []
  for (const row of active) {
    if (row.target_path !== source) continue
    if (row.source_path === resolved) disable.push(row.id)
    else retarget.push({ id: row.id, target_path: resolved })
  }
  return { ok: true, target: resolved, retarget, disable }
}

export async function saveRedirect(scope: MedusaContainer, input: {
  source: string; target: string; actor: string; origin: "manual" | "handle_change"; enabled?: boolean
}) {
  const service = contentService(scope)
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  return locking.execute("florist-redirects", async () => {
    const related = await service.listFloristRedirects({
      $or: [
        { source_path: [input.source, input.target] },
        { target_path: input.source },
      ],
    })
    const [existing] = related.filter((row) => row.source_path === input.source)
    if (input.enabled === false) {
      if (!existing) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Redirect not found.")
      return service.updateFloristRedirects({ id: existing.id, enabled: false })
    }
    const plan = planRedirect(related, input.source, input.target)
    if (!plan.ok) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, plan.reason === "SAME_PATH"
        ? "The old and new paths must differ."
        : "This redirect would send visitors back to the old path.")
    }
    for (const row of plan.retarget) {
      await service.updateFloristRedirects(row)
    }
    for (const id of plan.disable) {
      await service.updateFloristRedirects({ id, enabled: false })
    }
    const values = { target_path: plan.target, enabled: true, origin: input.origin, created_by: input.actor }
    return existing
      ? service.updateFloristRedirects({ id: existing.id, ...values })
      : service.createFloristRedirects({ source_path: input.source, ...values })
  })
}

export const catalogueBase = { product: "/products", collection: "/collections" } as const

/**
 * Records the current handle of a product or collection and, when it differs
 * from the last known handle, redirects the old path to the new one.
 */
export async function trackCatalogueHandle(
  scope: MedusaContainer, entity: keyof typeof catalogueBase, entityId: string, handle: string | null | undefined
) {
  if (!handle) return null
  const service = contentService(scope)
  const locking = scope.resolve<ILockingModule>(Modules.LOCKING)
  const previous = await locking.execute(`florist-handle:${entity}:${entityId}`, async () => {
    const [record] = await service.listFloristHandleRecords({ entity, entity_id: entityId })
    if (!record) {
      await service.createFloristHandleRecords({ entity, entity_id: entityId, handle })
      return null
    }
    if (record.handle === handle) return null
    await service.updateFloristHandleRecords({ id: record.id, handle })
    return record.handle
  })
  if (!previous) return null
  const source = redirectPath.safeParse(`${catalogueBase[entity]}/${previous}`)
  const target = redirectPath.safeParse(`${catalogueBase[entity]}/${handle}`)
  if (!source.success || !target.success) return null
  return saveRedirect(scope, { source: source.data, target: target.data, actor: "system", origin: "handle_change" })
}
