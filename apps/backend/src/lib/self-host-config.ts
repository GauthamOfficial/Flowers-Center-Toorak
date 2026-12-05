import { MedusaError } from "@medusajs/framework/utils"
import { newsletterConfig } from "../modules/florist-content/newsletter-token"
import { mediaBaseUrl } from "../modules/florist-content/media-url"
import { adminUrl, storefrontUrl } from "../modules/florist-content/password-reset"

export function selfHostInfrastructure(env: NodeJS.ProcessEnv) {
  const redisUrl = env.REDIS_URL
  const split = env.MEDUSA_WORKER_MODE === "server" || env.MEDUSA_WORKER_MODE === "worker"
  if (split && env.NODE_ENV === "production" && !redisUrl) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "REDIS_URL is required for separate Medusa server and worker processes.")
  }
  if (env.NODE_ENV === "production" && split &&
      (![env.JWT_SECRET, env.COOKIE_SECRET].every((secret) => secret && secret.length >= 32) ||
        env.JWT_SECRET === env.COOKIE_SECRET)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Set independent JWT_SECRET and COOKIE_SECRET values of at least 32 characters.")
  }
  if (env.NODE_ENV === "production" && split &&
      (!env.FLORIST_CHECKOUT_SALES_CHANNEL_ID || !env.FLORIST_TERMS_VERSION ||
        !env.FLORIST_CHECKOUT_SECRET || env.FLORIST_CHECKOUT_SECRET.length < 32 ||
        env.FLORIST_CHECKOUT_SECRET === env.JWT_SECRET || env.FLORIST_CHECKOUT_SECRET === env.COOKIE_SECRET)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Configure the florist checkout channel, terms version and an independent checkout secret.")
  }
  if (env.NODE_ENV === "production" && split && env.STRIPE_TEST_SECRET_KEY && !env.STRIPE_TEST_WEBHOOK_SECRET) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "A Stripe webhook signing secret is required for Stripe-enabled staging.")
  }
  if (env.NODE_ENV === "production" && split && env.FLORIST_NEWSLETTER_ENABLED === "true" &&
      (!newsletterConfig(env) || [env.FLORIST_CHECKOUT_SECRET, env.JWT_SECRET, env.COOKIE_SECRET].includes(env.FLORIST_NEWSLETTER_KEY))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Configure a separate newsletter signing key, consent version, HTTPS origin and verified email sender.")
  }
  if (env.NODE_ENV === "production" && split) {
    const s3Ready = Boolean(env.FLORIST_MEDIA_HOST && env.S3_BUCKET && env.S3_REGION && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)
    if (env.FLORIST_MEDIA_HOST ? !s3Ready : !mediaBaseUrl(env)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA,
        "Configure image storage: FLORIST_MEDIA_HOST with the S3 bucket credentials, or FLORIST_MEDIA_STORAGE=local with an HTTPS MEDUSA_BACKEND_URL.")
    }
  }
  if (env.NODE_ENV === "production" && split && env.FLORIST_MAIL_ENABLED === "true" && (!adminUrl(env) || !storefrontUrl(env))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA,
      "Set FLORIST_ADMIN_URL and FLORIST_STOREFRONT_URL to HTTPS addresses so password reset links work.")
  }
  const file = fileModule(env)
  return {
    redisUrl,
    modules: [
      ...(redisUrl ? [
        {
          resolve: "@medusajs/medusa/caching",
          options: {
            providers: [{ resolve: "@medusajs/medusa/caching-redis", id: "redis", options: { redisUrl } }],
          },
        },
        { resolve: "@medusajs/medusa/event-bus-redis", options: { redisUrl } },
        { resolve: "@medusajs/medusa/workflow-engine-redis", options: { redis: { redisUrl } } },
        {
          resolve: "@medusajs/medusa/locking",
          options: {
            providers: [{
              resolve: "@medusajs/medusa/locking-redis", id: "redis", is_default: true, options: { redisUrl },
            }],
          },
        },
      ] : []),
      file,
    ],
  }
}

const positive = (value: string | undefined, fallback: number) => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : fallback
}

/**
 * Every upload goes through the florist image provider, which stores images as
 * WebP. Files live in S3-compatible storage when FLORIST_MEDIA_HOST is set and
 * in the backend's `static` folder otherwise, which Medusa serves at /static.
 * In production that folder must be a persistent volume (FLORIST_MEDIA_STORAGE=local).
 */
export function fileModule(env: NodeJS.ProcessEnv) {
  const backendUrl = (env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")
  const storage = env.FLORIST_MEDIA_HOST ? {
    storage: "s3" as const,
    storage_options: {
      file_url: `https://${env.FLORIST_MEDIA_HOST}`, bucket: env.S3_BUCKET,
      region: env.S3_REGION, access_key_id: env.S3_ACCESS_KEY_ID,
      secret_access_key: env.S3_SECRET_ACCESS_KEY, endpoint: env.S3_ENDPOINT || undefined,
      cache_control: "public, max-age=31536000, immutable",
      // Buckets with object ownership enforced reject ACL headers; reads are then granted by bucket policy.
      ...(env.S3_DISABLE_ACL === "true" && { acl: false }),
    },
  } : {
    storage: "local" as const,
    storage_options: { upload_dir: "static", backend_url: `${backendUrl}/static` },
  }
  return {
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [{
        resolve: "./src/modules/florist-image-file", id: "florist-image",
        options: {
          ...storage,
          max_dimension: positive(env.FLORIST_IMAGE_MAX_DIMENSION, 2560),
          quality: positive(env.FLORIST_IMAGE_QUALITY, 82),
          max_bytes: positive(env.FLORIST_IMAGE_MAX_MB, 15) * 1024 * 1024,
        },
      }],
    },
  }
}
