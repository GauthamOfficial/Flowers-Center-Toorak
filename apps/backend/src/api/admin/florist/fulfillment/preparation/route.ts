import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listPreparation, preparationCsv, preparationFilters } from "../../../../../modules/florist-fulfillment/preparation"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "private, no-store")
  const parsed = preparationFilters.safeParse(req.query)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose a valid preparation date and filters.")
  }
  const rows = await listPreparation(req.scope, parsed.data)
  if (parsed.data.format === "csv") {
    res.setHeader("Content-Disposition", `attachment; filename="florist-preparation-${parsed.data.date}.csv"`)
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.send(preparationCsv(rows))
    return
  }
  res.json({ rows })
}
