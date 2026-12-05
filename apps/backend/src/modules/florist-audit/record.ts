import type { MedusaContainer } from "@medusajs/framework/types"
import { FLORIST_AUDIT } from "."
import type FloristAuditService from "./service"
import { auditChanges } from "./changes"

export type AuditInput = {
  actor_id: string
  action: string
  entity: string
  entity_id: string
  reason?: string | null
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
}

export const auditService = (scope: MedusaContainer) =>
  scope.resolve<FloristAuditService>(FLORIST_AUDIT)

// Records who changed what. Call after the change has been persisted.
export async function recordAudit(scope: MedusaContainer, input: AuditInput) {
  const { before, after, reason, ...event } = input
  return auditService(scope).createFloristAuditEvents({
    ...event,
    reason: reason ?? null,
    changes: before === undefined && after === undefined ? null : auditChanges(before, after),
  })
}
