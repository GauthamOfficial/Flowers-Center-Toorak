import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import FloristImageFileService from "./service"

export default ModuleProvider(Modules.FILE, {
  services: [FloristImageFileService],
})
