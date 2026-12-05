import "server-only"
import { notFound, permanentRedirect } from "next/navigation"
import { sdk } from "@lib/config"

type Redirect = { source_path: string; target_path: string }

const internalPath = /^(?:\/[a-z0-9][a-z0-9._~-]*)+$/

/**
 * Sends a missing storefront path to its merchant-managed replacement, such as a
 * renamed product, or shows the not found page. Call only after the requested
 * record was not found, so live pages never pay for the lookup.
 */
export async function redirectOrNotFound(countryCode: string, path: string): Promise<never> {
  const redirect = await sdk.client.fetch<{ redirect: Redirect }>("/store/florist/redirects", {
    method: "GET", query: { path: path.toLowerCase() }, next: { revalidate: 60 },
  }).then(({ redirect }) => redirect).catch(() => null)
  if (redirect && internalPath.test(redirect.target_path)) {
    permanentRedirect(`/${countryCode}${redirect.target_path}`)
  }
  notFound()
}
