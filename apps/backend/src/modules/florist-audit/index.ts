import { Module } from "@medusajs/framework/utils"
import FloristAuditService from "./service"

export const FLORIST_AUDIT = "floristAudit"

export default Module(FLORIST_AUDIT, { service: FloristAuditService })
