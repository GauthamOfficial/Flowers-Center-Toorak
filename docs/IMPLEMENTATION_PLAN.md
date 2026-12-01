# Implementation plan

[PRD](../PRD.MD) is the requirements baseline. [Feature matrix](FEATURE_MATRIX.md) maps requirements to code and tests. [Roadmap](ROADMAP.md) records the review gates. The initial repository delivers Phase 00 planning, starter verification and rebranding.

## Phase 01 — Australian commerce foundation

- Keep Medusa Product, Price, Inventory, Sales Channel, Region, Promotion, Cart, Customers, Fulfillment, Payment and Orders authoritative. Create a repeatable AU development seed using workflows with synthetic records, an explicit environment guard and a deterministic sales channel, stock location and publishable key association. Audit startup migrations that seed European demo merchandise. Provide an additive transition for databases that already ran them, and test fresh installs and upgrades.
- Add catalogue profile and typed flower/occasion attributes behind linked models. Use variants for price-bearing and stock-bearing sizes, wraps and gifts. Confirm native Collections cardinality and use a linked curated group for extra membership where needed. Product Admin widgets handle florist fields while native pricing, inventory and catalogue remain in their current pages.
- Prove the official Stripe provider and Store SDK in an isolated AU/AUD test purchase. Pin provider configuration and inspect installed hooks, native checkout authorization/capture order, payment session amounts and idempotency, native stock reservation and pickup-compatible shipping/tax validation. Use real development PostgreSQL in integration tests.
- Inventory payment/session/initiation, cart mutation/completion, customer data, alternate storefront and Admin/draft paths. Prove Medusa RBAC and Audit options against pinned packages. Derive an explicit endpoint matrix as input to P3–P5. Resolve inherited storefront lint errors, establish Windows-compatible test invocation and enforce type checks independent of Next builds.

## Phase 02 — Premium storefront and discovery

- Establish accessible typography, spacing, color and interaction tokens. Use ivory/ink/botanical colors with contrast-approved components, licensed serif and sans fonts, and original photography. Prototype touch, keyboard and desktop behavior for home, collection, PDP, cart, checkout, account, service and delivery calendar. Use a 320px overflow check and prioritize responsive image sizes, low layout shift and crisp pricing/availability.
- Reuse native category and collection routes, navigation primitives, search adapter, gallery/variant selection, cart drawer and account patterns. Index approved facets/curation with bounded queries, deterministic ties, channel status gates, and native calculated price rechecks. Validate sorting and faceting with representative multi-variant and sale data.
- Build a renderer for predefined home block patterns with synthetic content. Reuse it when P5 adds merchant publishing. Use safe links and purposeful visible labels. Design loading, empty, error, closed-window, stock and no-slot states together with purchase screens.

## Phase 03 — Florist order vertical slices

- Build zones and preview first. Version editable rules and expose validated `POST /store/florist/availability` and administrative preview. Define postcode/suburb precedence, ambiguity errors, horizon, exact cutoff and deterministic multi-location allocation. Connect the calculated charge to native shipping methods; test promotions and tax.
- Add Melbourne calendar, overrides and availability with strict timezone/cutoff rules. Enforce one date, location, method and destination per order. Expand authoritative validation to cart mutation, details, prepare and completion. Add managed gifts with line grouping and per-item personalization. Price-bearing choices resolve to native variants.
- Add transactionally guarded capacity buckets and holds, idempotent attempts and revalidation. Coordinate with Medusa inventory reservations and supported cart workflow hooks. Remove or equivalently restrict alternate paths before enabling the florist sales channel. Commit snapshots at order booking. Implement preparation, privacy-aware print/export, status mapping and audited rescheduling.

## Phase 04 — Checkout, Stripe and events

- Preserve native checkout controls while wiring Australian purchaser, recipient or collector, separate billing, terms version and marketing opt-in. Use one official payment provider path. Catch stale holds and totals with actionable failures and explicit reacceptance. Bind guest carts to storefront-issued session grants and verify ownership server-side. Private confirmation uses short-lived, scoped tokens or customer auth.
- Choose capture sequencing using the tested integration and approved workflow. Verify webhook signature via the official provider, process durable retries, reconcile payment/amount/currency with native order and booking, and return pending until ready. Coordinate cancellation/expiry and recovery so a live 3DS session cannot silently release capacity. Use auditable void/refund or safe retry for unmatched payments.
- Wire operational notifications through subscribers and durable outbox. Use provider backoff, dedupe, dead-letter visibility and authorized resend. Test decline, 3DS, double submit, webhook replay, delayed payment, provider failure, refund and policy-driven capacity release.

## Phase 05 — Merchant content and operations

- Ship merchant-friendly editing for branding presets, navigation, ordered home blocks, pages, local SEO, policy copy, blog and announcements. Validate typed content, references, publish deadlines and redirects. Link revisions to media and use expiring preview with no public cache. Use authenticated invalidation and a 60s fallback for published content.
- Reuse Medusa Admin routes, widgets and components with verified policies. Add Today, preparation, capacity, enquiries, reviews, reports, audit references, integration health and exports. Reports state currency/date basis and map capture/refund data without storing duplicate financial records. Test permissions at route and response-field boundaries and sanitize CSV cell values.
- Build service enquiry, review moderation, newsletter consent and suppression with minimal retained contact data. Derive sitemap, canonicals and structured data from approved public records. Tune image optimization and indexed search. Review merchant support processes and published policy language with the owner.

## Phases 06–08 — Conditional work, staging and handover

- Keep alcohol, ticketed workshop and automatic recurring features disabled pending written decisions. Scope approved extensions independently with testable operations and compliance inputs.
- Build versioned Docker images and Hostinger Compose staging. Add idempotent migrations, Caddy TLS, worker/Redis, offsite backups, alerts and a restore drill. Test 25 concurrent visitors plus five checkouts, p95 ordinary reads <750 ms excluding provider latency and unexpected errors <1%. Test capacity races independently. Track WCAG 2.2 AA and provisional p75 LCP ≤2.5s, INP ≤200ms and CLS ≤0.1.
- Deliver `docs/API.md`, `docs/ADMIN_GUIDE.md`, `docs/DEPLOYMENT.md`, `docs/RUNBOOK.md`, `docs/TEST_REPORT.md` and merchant handover by their review gates. CI and staging use synthetic data and no live credentials. Production activation requires approved policies, accounts, data, TLS, payment reconciliation, restore evidence and merchant sign-off.

## Acceptance policy

Each vertical slice delivers data model and migration evidence where needed, validated workflows, per-role API enforcement, merchant operations, accessible buyer-facing behavior, and automated regression coverage. Test business calculations with fixed clocks and en-AU/AUD fixtures. Exercise PostgreSQL/Redis-backed modules and workflow failure recovery in integration and use browser E2E for public purchase and merchant workflows. Record results and remaining defects in [Progress](PROGRESS.md).
