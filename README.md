# Flowers-Center-Toorak

Flowers Center Toorak is a premium florist e-commerce project for Melbourne, Australia. This repository contains the Medusa v2 backend and Admin, the Next.js storefront and project documentation.

[PRD](PRD.MD) · [Baseline](docs/BASELINE.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md) · [Feature matrix](docs/FEATURE_MATRIX.md) · [System architecture](docs/ARCHITECTURE.md) · [Database architecture](docs/DATABASE_ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Decisions](docs/DECISIONS.md) · [Progress](docs/PROGRESS.md)

[API](docs/API.md) · [Merchant Admin guide](docs/ADMIN_GUIDE.md) · [Deployment](docs/DEPLOYMENT.md) · [Runbook](docs/RUNBOOK.md) · [Test report](docs/TEST_REPORT.md) · [Client handover](docs/HANDOVER.md)

## Getting started

This sets up the backend with Admin and the storefront on your computer, with synthetic Australian demo data. Commands run from the repository root unless a step says otherwise.

### What you need

- **Node.js** 22 or later
- **pnpm** 10.11.1. If `pnpm` is not installed, put `npx -y pnpm@10.11.1` in front of each command instead, for example `npx -y pnpm@10.11.1 install`. On Windows PowerShell, use `pnpm.cmd` if the execution policy blocks `pnpm`.
- **PostgreSQL** 15 or later, with an empty database for development
- Redis is optional locally. Without it, Medusa uses in-memory events, locks and cache.

### One-time setup

1. **Install packages.**

   ```bash
   pnpm install --frozen-lockfile
   ```

2. **Create a database**, for example `flowers_dev`:

   ```bash
   createdb flowers_dev
   ```

3. **Configure the backend.** Copy `apps/backend/.env.template` to `apps/backend/.env` and set:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | For example `postgres://postgres:password@localhost:5432/flowers_dev` |
   | `DB_NAME` | `flowers_dev` |
   | `JWT_SECRET`, `COOKIE_SECRET`, `FLORIST_CHECKOUT_SECRET` | Three different random values (see below) |
   | `FLORIST_TERMS_VERSION` | Any label, for example `dev-v1` |
   | `SEED_AU_DEMO` | `true` |

   Generate each random value with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Leave `FLORIST_MEDIA_HOST` empty. Uploaded images are then saved in `apps/backend/static` and converted to WebP. Setting it switches storage to S3, which needs S3 credentials.

4. **Create the tables and demo data.**

   ```bash
   cd apps/backend
   pnpm exec medusa db:migrate
   cd ../..
   pnpm backend:seed
   ```

5. **Create your Admin login.**

   ```bash
   cd apps/backend
   pnpm exec medusa user -e you@example.com -p "a-strong-password"
   cd ../..
   ```

6. **Start the backend once** to look up three values: `pnpm backend:dev`, then sign in at http://localhost:9000/app.
   - **Owner user ID:** Settings → Users → your user. The ID starts with `user_`. Put it in `FLORIST_OWNER_USER_ID` in `apps/backend/.env`. This unlocks the florist pages: calendar, media library, site settings and reports.
   - **Sales channel ID:** Settings → Sales Channels → **Flowers Center Toorak AU Demo**. The ID starts with `sc_`. Put it in `FLORIST_CHECKOUT_SALES_CHANNEL_ID`.
   - **Publishable key:** Settings → Publishable API Keys → **Flowers Center Toorak AU Demo Storefront**. Copy the key for the next step.

   Stop the backend with `Ctrl+C`.

7. **Configure the storefront.** Copy `apps/storefront/.env.template` to `apps/storefront/.env.local` and set:

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | The publishable key from step 6 |
   | `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | `http://localhost:9000` |
   | `NEXT_PUBLIC_DEFAULT_REGION` | `au` |
   | `FLORIST_CHECKOUT_SALES_CHANNEL_ID`, `FLORIST_CHECKOUT_SECRET`, `FLORIST_TERMS_VERSION` | The same values as in `apps/backend/.env` |
   | `FLORIST_PREVIEW_CONTENT` | `true` to show the sample hero photo |

### Start the system

Make sure PostgreSQL is running, then use two terminals.

| Terminal | Command | Open |
|---|---|---|
| 1. Backend and Admin | `pnpm backend:dev` | Admin: http://localhost:9000/app |
| 2. Storefront | `pnpm storefront:dev` | Shop: http://localhost:8000/au |

Wait for the backend to report that the server is ready before you open the storefront. The first page load of each is slow while it compiles.

To stop, press `Ctrl+C` in each terminal.

After pulling new code, run `pnpm install`, then `pnpm exec medusa db:migrate` in `apps/backend`, before starting.

### Troubleshooting

| Problem | Fix |
|---|---|
| `EADDRINUSE` on port 9000 or 8000 | An earlier run is still holding the port. Close it, or on Windows run `Get-NetTCPConnection -LocalPort 9000,8000 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }` |
| Florist pages answer "requires the configured store owner" | `FLORIST_OWNER_USER_ID` does not match your login. Check it and restart the backend. |
| Storefront shows no products | Check the publishable key and backend URL in `.env.local`, and that the backend is running. |
| Upload error about S3 credentials | Clear `FLORIST_MEDIA_HOST` in `apps/backend/.env` for local development. |
| `pnpm install` fails with certificate or network errors | The network is blocking the npm registry. Try another network. |
| Forgotten Admin password and email is off | Create another user with `medusa user` (step 5) and update `FLORIST_OWNER_USER_ID`. |

### Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
```

See [Phase 01 verification](docs/COMMERCE_BOUNDARIES.md#local-verification) for the database-backed HTTP suites.

Keep populated `.env` files and private data out of Git. Legacy European fixtures require `SEED_LEGACY_EU_DEMO=true` before the first migration of an isolated database; most development uses the AU fixture instead.

### Scoped florist checkout

Set `FLORIST_CHECKOUT_SALES_CHANNEL_ID` to the AU demo sales channel on both apps. Configure a shared, independent `FLORIST_CHECKOUT_SECRET` of at least 32 characters and matching synthetic `FLORIST_TERMS_VERSION` values. In Florist Calendar, create a synthetic rule for a test postcode and the **Melbourne Demo Studio** location. Link **Demo Delivery** with a fee of 1250 AUD cents and choose future slots with available capacity. Set `FLORIST_PREVIEW_CONTENT=true` locally to preview the provisional hero from the [design notes](docs/DESIGN.md).

To exercise zone fees, base-fee waivers or date surcharges, link the rule to **Demo Calculated Delivery** instead. The checkout shows the amount after the shopper checks availability for a date and applies it through Medusa when the shopper continues. Use the draft preview in Florist Calendar to check a synthetic basket before enabling the rule.

For the pickup demo, enable a pickup rule for **Melbourne Demo Studio** linked to **Demo Studio Pickup** with a zero fee and future collection slots. A configured pickup rule reveals **Collect in store** in checkout. The shopper enters collector contact details and a billing address. The native fulfillment record uses the configured shop address.

Run `pnpm --filter @flowers-center-toorak/backend run test:integration:http -- florist-scoped` against the isolated development API. The suite expects `FLORIST_SMOKE_API`, `FLORIST_SMOKE_KEY`, `FLORIST_SMOKE_SECRET`, `FLORIST_SMOKE_TERMS`, `FLORIST_SMOKE_OWNER_EMAIL` and `FLORIST_SMOKE_OWNER_PASSWORD` in the invoking environment. It creates synthetic orders, content and accounts and uses the local native payment provider.

## Stripe test mode

Set `STRIPE_TEST_SECRET_KEY` in the backend environment and `NEXT_PUBLIC_STRIPE_KEY` in the storefront environment to keys from the same merchant-owned Stripe test account. For webhook testing, set the Stripe CLI signing secret in `STRIPE_TEST_WEBHOOK_SECRET` and forward to `/hooks/payment/stripe_stripe` on the local backend. Restart both apps and rerun the AU seed to select Stripe in the demo region. The configuration uses manual capture for the test proof. Verify authorization in Medusa and Stripe before capturing from the native Admin. [Medusa Stripe provider](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe)

## Licence and provenance

The project incorporates Medusa DTC Starter source under the MIT licence. See [LICENSE](LICENSE) for the copyright and permission notice and [Baseline](docs/BASELINE.md) for the source revision. [AGENTS.md](AGENTS.md) preserves the upstream engineering guide. Where upstream examples refer to `@dtc/*`, use `@flowers-center-toorak/*`.
