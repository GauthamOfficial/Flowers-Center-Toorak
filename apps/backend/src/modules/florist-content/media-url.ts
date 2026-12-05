/**
 * Uploaded files are served from the S3 media host in staging and production,
 * and from the backend's `static` folder in local development.
 */
export function isApprovedMediaUrl(url: string, env: NodeJS.ProcessEnv = process.env) {
  if (!URL.canParse(url)) {
    return false
  }
  const address = new URL(url)
  if (address.username || address.password || address.search || address.hash) {
    return false
  }
  if (env.FLORIST_MEDIA_HOST) {
    return address.protocol === "https:" && address.hostname === env.FLORIST_MEDIA_HOST && !address.port
  }
  if (env.NODE_ENV === "production") {
    return false
  }
  const local = new URL(`${(env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")}/static/`)
  return address.origin === local.origin && address.pathname.startsWith(local.pathname)
}
