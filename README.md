# Flowers-Center-Toorak

Flowers Center Toorak is a premium florist e-commerce project for Melbourne, Australia. This repository contains the Medusa v2 backend and Admin, the Next.js storefront, and the Phase 00 technical design.

[PRD](PRD.MD) · [Baseline](docs/BASELINE.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md) · [Feature matrix](docs/FEATURE_MATRIX.md) · [System architecture](docs/ARCHITECTURE.md) · [Database architecture](docs/DATABASE_ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Decisions](docs/DECISIONS.md) · [Progress](docs/PROGRESS.md)

## Local baseline

Use Node.js 22.23.4 and pnpm 10.11.1 for the recorded baseline, with PostgreSQL 15 or later in an isolated development database. Work from the repository root unless a command names a workspace.

1. Run `pnpm install --frozen-lockfile`.
2. Copy `apps/backend/.env.template` to `apps/backend/.env`. Set `DATABASE_URL` to the isolated development database. Generate independent random values for `JWT_SECRET` and `COOKIE_SECRET`.
3. From `apps/backend`, run `pnpm exec medusa db:migrate`. Starter migrations initialize a European demo region. Run `pnpm exec medusa exec ./src/scripts/seed-demo-products.ts` for sample catalogue data only in the isolated development database.
4. Start the backend with `pnpm backend:dev` from the root. Use the Medusa CLI to create a local Admin user, then sign in at `http://localhost:9000/app` to retrieve the sales channel's publishable API key.
5. Copy `apps/storefront/.env.template` to `apps/storefront/.env.local` and set `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`. Use `dk` for the existing demo seed. Start the storefront with `pnpm storefront:dev` and open `http://localhost:8000`.
6. See [Baseline](docs/BASELINE.md) for the build, lint and smoke checks and their results. Use the native system payment provider for the isolated starter smoke. The AU seed and Stripe test integration are Phase 01 deliverables.

The sample environment templates document configuration keys. Keep populated environment files, credentials and private data out of Git. Hostinger VPS is the target for Phase 07 staging and Phase 08 launch.

## Licence and provenance

The project incorporates Medusa DTC Starter source under the MIT licence. See [LICENSE](LICENSE) for the copyright and permission notice and [Baseline](docs/BASELINE.md) for the source revision. [AGENTS.md](AGENTS.md) preserves the upstream engineering guide. The package scopes now use `@flowers-center-toorak/*`. Where an example refers to `@dtc/*`, substitute the current scope.
