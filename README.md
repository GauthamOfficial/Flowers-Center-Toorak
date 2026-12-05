# Flowers-Center-Toorak

Flowers Center Toorak is a premium florist e-commerce project for Melbourne, Australia. This repository contains the Medusa v2 backend and Admin, the Next.js storefront and project documentation.

[PRD](PRD.MD) · [Baseline](docs/BASELINE.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md) · [Feature matrix](docs/FEATURE_MATRIX.md) · [System architecture](docs/ARCHITECTURE.md) · [Database architecture](docs/DATABASE_ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Decisions](docs/DECISIONS.md) · [Progress](docs/PROGRESS.md)

[API](docs/API.md) · [Merchant Admin guide](docs/ADMIN_GUIDE.md) · [Deployment](docs/DEPLOYMENT.md) · [Runbook](docs/RUNBOOK.md) · [Test report](docs/TEST_REPORT.md) · [Client handover](docs/HANDOVER.md)

## Local Australian demo

Use Node.js 22.23.4, pnpm 10.11.1 and an isolated PostgreSQL 15+ development database. Run commands from the repository root unless a step names a workspace.

1. Run `pnpm install --frozen-lockfile`.
2. Copy `apps/backend/.env.template` to `apps/backend/.env`. Set `DATABASE_URL` to the isolated database and generate independent random `JWT_SECRET` and `COOKIE_SECRET` values.
3. From `apps/backend`, run `pnpm exec medusa db:migrate`. Start `pnpm backend:dev` from the root and let Medusa initialize the search index. Create a local user with the Medusa CLI and sign in at `http://localhost:9000/app`. Use the authenticated `GET /admin/users/me` response to find the owner user ID. Set `FLORIST_OWNER_USER_ID` in the backend environment and restart the backend to use the product profile editor.
4. Set `SEED_AU_DEMO=true` in the local backend environment and run `pnpm backend:seed` from the root. This adds synthetic Australian variants, prices, stock and a delivery option. It preserves existing legacy records. Use the publishable key titled **Flowers Center Toorak AU Demo Storefront** in the next step.
5. Copy `apps/storefront/.env.template` to `apps/storefront/.env.local`, set `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` to that key, and run `pnpm storefront:dev`. Open `http://localhost:8000/au`. The native system payment provider is for the isolated demo when Stripe test keys are absent.
6. Run `pnpm lint`, `pnpm typecheck` and `pnpm test` from the root. See [Phase 01 verification](docs/COMMERCE_BOUNDARIES.md#local-verification) for the database-backed HTTP suite. In Windows PowerShell, use `pnpm.cmd` when required by the local execution policy.

Keep populated environment files and private data outside Git. Legacy European fixtures require `SEED_LEGACY_EU_DEMO=true` before the first migration of an isolated database. Most development uses the AU fixture instead.

### Scoped florist checkout

Set `FLORIST_CHECKOUT_SALES_CHANNEL_ID` to the AU demo sales channel on both apps. Configure a shared, independent `FLORIST_CHECKOUT_SECRET` of at least 32 characters and matching synthetic `FLORIST_TERMS_VERSION` values. In Florist Calendar, create a synthetic rule for a test postcode and the **Melbourne Demo Studio** location. Link **Demo Delivery** with a fee of 1250 AUD cents and choose future slots with available capacity. Set `FLORIST_PREVIEW_CONTENT=true` locally to preview the provisional hero from the [design notes](docs/DESIGN.md).

To exercise zone fees, base-fee waivers or date surcharges, link the rule to **Demo Calculated Delivery** instead. The checkout shows the amount after the shopper checks availability for a date and applies it through Medusa when the shopper continues. Use the draft preview in Florist Calendar to check a synthetic basket before enabling the rule.

For the pickup demo, enable a pickup rule for **Melbourne Demo Studio** linked to **Demo Studio Pickup** with a zero fee and future collection slots. A configured pickup rule reveals **Collect in store** in checkout. The shopper enters collector contact details and a billing address. The native fulfillment record uses the configured shop address.

Run `pnpm --filter @flowers-center-toorak/backend run test:integration:http -- florist-scoped` against the isolated development API. The suite expects `FLORIST_SMOKE_API`, `FLORIST_SMOKE_KEY`, `FLORIST_SMOKE_SECRET`, `FLORIST_SMOKE_TERMS`, `FLORIST_SMOKE_OWNER_EMAIL` and `FLORIST_SMOKE_OWNER_PASSWORD` in the invoking environment. It creates synthetic orders, content and accounts and uses the local native payment provider.

## Stripe test mode

Set `STRIPE_TEST_SECRET_KEY` in the backend environment and `NEXT_PUBLIC_STRIPE_KEY` in the storefront environment to keys from the same merchant-owned Stripe test account. For webhook testing, set the Stripe CLI signing secret in `STRIPE_TEST_WEBHOOK_SECRET` and forward to `/hooks/payment/stripe_stripe` on the local backend. Restart both apps and rerun the AU seed to select Stripe in the demo region. The configuration uses manual capture for the test proof. Verify authorization in Medusa and Stripe before capturing from the native Admin. [Medusa Stripe provider](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe)

## Licence and provenance

The project incorporates Medusa DTC Starter source under the MIT licence. See [LICENSE](LICENSE) for the copyright and permission notice and [Baseline](docs/BASELINE.md) for the source revision. [AGENTS.md](AGENTS.md) preserves the upstream engineering guide. Where upstream examples refer to `@dtc/*`, use `@flowers-center-toorak/*`.
