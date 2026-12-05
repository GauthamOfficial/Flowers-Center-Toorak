import { MedusaService } from "@medusajs/framework/utils"
import { FloristAuditEvent } from "./models/florist-audit-event"

export default class FloristAuditService extends MedusaService({
  FloristAuditEvent,
}) {}
