import { MedusaService } from "@medusajs/framework/utils"
import { FloristDateOverride } from "./models/florist-date-override"
import { FloristReservation } from "./models/florist-reservation"
import { FloristServiceRule } from "./models/florist-service-rule"

export default class FloristFulfillmentService extends MedusaService({
  FloristServiceRule,
  FloristDateOverride,
  FloristReservation,
}) {}
