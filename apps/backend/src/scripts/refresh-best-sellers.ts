import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { refreshBestSellers } from "../modules/florist-catalogue/best-sellers"

// Rebuilds the best-seller ranking now and re-indexes every ranked product.
export default async function refreshBestSellersNow({ container }: ExecArgs) {
  const result = await refreshBestSellers(container, { reindexAll: true })
  container.resolve(ContainerRegistrationKeys.LOGGER)
    .info(`Best sellers: ${result.products} products sold, ${result.changed} rankings changed.`)
}
