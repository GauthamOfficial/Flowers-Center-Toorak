import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { FLORIST_CONTENT } from "."
import { defaultSiteSettings, siteSettings, type SiteSettings } from "./schema"
import type FloristContentService from "./service"

export const SITE_SETTINGS_KEY = "site"

const service = (scope: MedusaContainer) => scope.resolve<FloristContentService>(FLORIST_CONTENT)

/** Saved settings, falling back to empty defaults when nothing valid is stored. */
export async function readSiteSettings(scope: MedusaContainer) {
  const [row] = await service(scope).listFloristSiteSettings({ key: SITE_SETTINGS_KEY })
  const parsed = siteSettings.safeParse(row?.value)
  return { settings: parsed.success ? parsed.data : defaultSiteSettings, updated_at: row?.updated_at ?? null, row }
}

export async function saveSiteSettings(scope: MedusaContainer, input: { settings: SiteSettings; actor: string; expected: string | null }) {
  const current = await readSiteSettings(scope)
  const stamp = current.updated_at ? new Date(current.updated_at).toISOString() : null
  if (stamp !== input.expected) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Settings were changed in another tab. Reload before saving.")
  }
  const value = siteSettings.parse(input.settings)
  const saved = current.row
    ? await service(scope).updateFloristSiteSettings({ id: current.row.id, value, updated_by: input.actor })
    : await service(scope).createFloristSiteSettings({ key: SITE_SETTINGS_KEY, value, updated_by: input.actor })
  return { before: current.settings, after: value, saved }
}
