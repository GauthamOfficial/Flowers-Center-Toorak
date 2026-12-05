/**
 * Where uploaded files are served from:
 * - S3-compatible storage on FLORIST_MEDIA_HOST when it is set, or
 * - the backend's `/static` folder: always in development, and in production
 *   when FLORIST_MEDIA_STORAGE=local (files kept on a persistent volume).
 * Production addresses must use HTTPS.
 */
export function mediaBaseUrl(env: NodeJS.ProcessEnv = process.env) {
  if (env.FLORIST_MEDIA_HOST) {
    return `https://${env.FLORIST_MEDIA_HOST}/`
  }
  const production = env.NODE_ENV === "production"
  if (production && env.FLORIST_MEDIA_STORAGE !== "local") {
    return null
  }
  const backend = (env.MEDUSA_BACKEND_URL || (production ? "" : "http://localhost:9000")).replace(/\/+$/, "")
  if (!backend || !URL.canParse(backend)) {
    return null
  }
  if (production && new URL(backend).protocol !== "https:") {
    return null
  }
  return `${backend}/static/`
}

export function isApprovedMediaUrl(url: string, env: NodeJS.ProcessEnv = process.env) {
  const base = mediaBaseUrl(env)
  if (!base || !URL.canParse(url)) {
    return false
  }
  const address = new URL(url)
  if (address.username || address.password || address.search || address.hash) {
    return false
  }
  const allowed = new URL(base)
  if (env.FLORIST_MEDIA_HOST) {
    return address.protocol === "https:" && address.hostname === env.FLORIST_MEDIA_HOST && !address.port
  }
  return address.origin === allowed.origin && address.pathname.startsWith(allowed.pathname)
}
