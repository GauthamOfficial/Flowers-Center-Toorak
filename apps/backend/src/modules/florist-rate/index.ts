import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import FloristRateService from "./service"

export default ModuleProvider(Modules.FULFILLMENT, { services: [FloristRateService] })
