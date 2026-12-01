# Starter baseline

Audited on 1 December 2026 against [PRD](../PRD.MD). This is the supplied official Medusa DTC Starter working tree. Its source commit was `2e5004fbb3e053869566f093532aac65a6797fbc` (`chore: update @medusajs/* to v2.23.1 (#108)`). The new project records provenance in documentation and starts with a new root commit. The original `LICENSE` retains the MIT copyright and permission notice (Copyright © 2022 Medusa). No submodule was present. [Source repository and revision](https://github.com/medusajs/dtc-starter/commit/2e5004fbb3e053869566f093532aac65a6797fbc) · [Medusa v2.23.1 release](https://github.com/medusajs/medusa/releases/tag/v2.23.1)

## Pinned toolchain

| Component | Pinned or observed value |
|---|---|
| Node.js | 22.23.4 used for Phase 00 checks. Root and backend require ≥22.23.4, above the original README floor of 22.22. |
| pnpm and lock | 10.11.1 from root `packageManager`. `pnpm-lock.yaml` format 9, unchanged. |
| PostgreSQL | 17.9 portable Windows binary for this smoke test. Original README floor is PostgreSQL 15. Pin the production image by release/digest in P7. |
| Medusa | Framework, backend, admin/draft-order packages and storefront SDK at 2.23.1; backend UI 4.3.0. |
| Frontend | Next 16.3.8 with App Router, React/React DOM 19.0.5, Tailwind 3.4.19, TypeScript 6.0.3. Root/backend React resolve to 19.3.1. |
| Build/test tools | Turbo 2.10.12, ESLint 9.39.5 at root, backend Jest 29.7.0 and @medusajs/test-utils 2.23.1. |

The supplied README, preserved agent guide, three manifests, lockfile importers/resolutions, Turbo, Next, Medusa and Jest config were reviewed. Relevant installed Medusa v2.23.1 package guides and upstream docs were checked for native architecture, authentication and extension seams. Medusa development skills/MCP were unavailable. The packaged agent guides and pinned upstream source are the reference for implementation API details.

## Observed starter behavior

| Area | Evidence and gap |
|---|---|
| Commerce | Native Medusa modules plus default store, sales channel/publishable key, European EUR demo, standard/express fulfillment and inventory seeded by `apps/backend/src/migration-scripts/initial-data-seed.ts`. The seed contains example apparel, tax regions and inflated sample stock. Optional demo seed adds sample catalogue; region policies are another migration script. App config registers no custom florist module or official Stripe provider. |
| Admin | Integrated Admin is served at `/app`. The package includes native catalogue, inventory, orders, promotions, region/settings and draft-order support code. Explicit production RBAC, Audit and scoped custom routes are absent. This release ships optional native RBAC and Audit tooling. Verify enabled policies at P1/P5 using package `AGENTS.md` and direct Admin route tests. |
| Storefront | Country-prefixed App Router paths and middleware, catalogue, collections and categories, PDP galleries and native variant selection, cart drawer and promotions, guest checkout, customer login/registration and profiles, address book and order/history/transfer. Actual behavior beyond the test rows below is code-audited. |
| Search | `apps/backend/src/search/product.ts` and search helpers map title/description/options, facets and price contexts. `apps/backend/src/api/middlewares.ts` constrains the public product index to published sales-channel products. Storefront InstantSearch adapter and refinements are reusable. Broader florist taxonomy, merch sorting and authoritative availability remain planned. |
| Stripe | Stripe Elements/JS wrappers and return flow exist alongside Adyen and manual/system UI. Backend config lacks a Stripe registration. Checkout idempotency, payment amount validation, signature handling and stock/booking orchestration require the proof in [Architecture](ARCHITECTURE.md). |
| SEO and policies | Policy pages/region helpers, metadata, sitemap, robots, JSON-LD and catalogue Markdown exist. Original photography, compliant content, CMS publishing, media, reviews and service workflows are planned. |
| Production and privacy | Local event bus/in-memory locking confirmed at startup. Redis server/worker separation, production CORS/secret validation, file/email provider, checkout privacy, retention, rate controls, CI and deployment are unimplemented. The storefront currently uses force-cache for private order reads, full URL fetch logging, ignored build type errors and unoptimized images. Review all four before staging. |
| Alternate entry points | `/buy/[items]`, cart resume, UCP cart/checkout and Medusa native routes need the same business controls or explicit removal from the live surface. The product search and storefront currently expose baseline demo behavior. |
| Repository | Removed upstream updater, starter onboarding banners and promotional assets, renamed app scopes and storefront labels, and hardened ignores. Preserved author attributions, licence, agent guide and framework identifiers. Root GitHub update action was the only checked-in workflow. |

## Executed checks

| Check | Result |
|---|---|
| Frozen install with Node 22.23.4 and pnpm 10.11.1 | Pass. Installed the pinned dependency graph. pnpm reported unapproved install scripts under the starter allowlist. |
| PostgreSQL and `pnpm exec medusa db:migrate` | Pass on fresh PostgreSQL 17.9, with native links, starter seed and region policy scripts. The database was isolated and bound to loopback. |
| Backend `pnpm run build` | Pass, including backend source and bundled Admin. |
| Storefront `pnpm run build` | Pass against the isolated Medusa service. Next warned about deprecated `middleware` naming and reported its build type check disabled in the upstream config. |
| Storefront `pnpm exec tsc --noEmit --incremental false` | Pass. |
| Lint | Backend passed. Storefront reported 10 errors and 28 warnings. All errors are in inherited `src/lib/data/cart.ts` (unused args and explicit any) and `src/modules/layout/components/language-select/index.tsx` (TypeScript directive style). Resolve at P1 without weakening lint rules. |
| Jest discovery by test mode | No specs discovered for backend unit, HTTP integration or module integration. Setup exists. The backend scripts use POSIX env assignments on Windows; discovery used PowerShell environment and Jest directly. Storefront has no discovered test suite. |
| Local service HTTP smoke | Admin shell, storefront home, catalogue and demo PDP returned HTTP 200. Home contained Flowers Center Toorak. |
| Native demo guest checkout | Store API created a cart, added one seeded variant, selected native shipping, initiated the system provider, and completed one nonzero EUR order. Repeating completion on the same cart returned the same order. This exercises backend commerce plus separate HTTP rendering checks. Browser-driven checkout, AU rules and Stripe are future acceptance checks. |
| Runtime security and production release | P7 delivers dependency and security scanning in CI, staging load/accessibility tests, recovery drill and launch evidence. |

Local tool commands may require `pnpm.cmd` in Windows PowerShell. Pin `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` to the isolated demo channel for Next. The root legacy `backend:seed` script targets a Turbo task with no backend script. Use Medusa migrations and the documented optional seed command. Capture Phase 01 before/after results in [Progress](PROGRESS.md).
