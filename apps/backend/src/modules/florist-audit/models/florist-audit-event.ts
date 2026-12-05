import { model } from "@medusajs/framework/utils"

export const FloristAuditEvent = model.define("florist_audit_event", {
  id: model.id({ prefix: "flaud" }).primaryKey(),
  actor_id: model.text(),
  action: model.text(),
  entity: model.text(),
  entity_id: model.text(),
  reason: model.text().nullable(),
  changes: model.json().nullable(),
}).indexes([
  { on: ["entity", "entity_id"] },
  { on: ["action"] },
  { on: ["created_at"] },
])
