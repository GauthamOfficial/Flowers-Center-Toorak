import { loadEnv, defineConfig } from "@medusajs/framework/utils"
import { getStripeTestProvider } from "./src/lib/stripe-test-config"
import { selfHostInfrastructure } from "./src/lib/self-host-config"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const stripe = getStripeTestProvider(
  process.env.STRIPE_TEST_SECRET_KEY,
  process.env.STRIPE_TEST_WEBHOOK_SECRET
)
const infrastructure = selfHostInfrastructure(process.env)

module.exports = defineConfig({
  admin: { disable: process.env.DISABLE_MEDUSA_ADMIN === "true" },
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: infrastructure.redisUrl,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  modules: [
    { resolve: "./src/modules/florist-catalogue" },
    { resolve: "./src/modules/florist-fulfillment" },
    { resolve: "./src/modules/florist-content" },
    { resolve: "./src/modules/florist-audit" },
    {
      resolve: "@medusajs/medusa/fulfillment",
      options: { providers: [
        { resolve: "@medusajs/medusa/fulfillment-manual", id: "manual" },
        { resolve: "./src/modules/florist-rate", id: "rate" },
      ] },
    },
    ...infrastructure.modules,
    ...(stripe
      ? [{
          resolve: "@medusajs/medusa/payment",
          options: { providers: [stripe] },
        }]
      : []),
  ],
})
