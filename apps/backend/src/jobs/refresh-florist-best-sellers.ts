import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { refreshBestSellers } from "../modules/florist-catalogue/best-sellers"

export default async function refreshFloristBestSellers(container: MedusaContainer) {
  const result = await refreshBestSellers(container)
  if (result.changed) {
    container.resolve(ContainerRegistrationKeys.LOGGER)
      .info(`Best-seller ranking updated for ${result.changed} products.`)
  }
}

export const config = {
  name: "refresh-florist-best-sellers",
  schedule: "17 * * * *",
}
