const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
// Uploaded images served by the backend itself (FLORIST_MEDIA_STORAGE=local).
const backendMedia = (() => {
  const url = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
  if (!url || !URL.canParse(url)) return []
  const { protocol, hostname, port } = new URL(url)
  if (hostname === "localhost") return []
  return [{ protocol: protocol.replace(":", ""), hostname, port, pathname: "/static/**" }]
})()

const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:countryCode/products/:handle",
        headers: [{ key: "Vary", value: "Accept" }],
      },
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/:countryCode/products/:handle([^/.]+).md",
          destination: "/:countryCode/products/:handle/markdown",
        },
        {
          source: "/:countryCode/products/:handle([^/.]+)",
          has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
          destination: "/:countryCode/products/:handle/markdown",
        },
      ],
    }
  },
  images: {
    // Next.js 16 refuses to optimise images from local addresses. The backend
    // serves uploads from localhost only in development.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        pathname: "/static/**",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
      ...(process.env.FLORIST_MEDIA_HOST
        ? [{ protocol: "https", hostname: process.env.FLORIST_MEDIA_HOST }]
        : []),
      ...backendMedia,
    ],
  },
}

module.exports = nextConfig
