# System architecture

The target is a Medusa v2 modular backend and a Next.js storefront on a merchant-owned Hostinger VPS. Keep the backend and Admin on the same Medusa service. Storefront uses Next App Router server components and server actions with the Medusa SDK. This is a Phase 00 design. See [Baseline](BASELINE.md) for current behavior.

```mermaid
flowchart TD
  C[Customers] --> P[Caddy HTTPS]
  S[Merchant staff] --> P
  T[Stripe] -->|Signed provider webhook| P
  P --> F[Next.js storefront]
  P --> B[Medusa API and Admin]
  F -->|Store SDK / internal network| B
  B --> D[(PostgreSQL)]
  B --> R[(Redis)]
  W[Medusa worker] --> D
  W --> R
  B --> T
  W --> T
  B --> M[S3-compatible media]
  W --> E[Transactional email]
  D --> K[Encrypted offsite backups]
```

## Responsibilities and interfaces

- **Storefront.** Display public catalogue, search and CMS with scoped cache tags and bounded TTL. Keep customer accounts, carts, live availability, order confirmation and preview private and uncached. Use the native Medusa channels and calculated price context. Use session-bound checkout grants, HttpOnly cookies, production Secure and compatible SameSite, CSRF defenses and trusted origin configuration. Guard direct-buy, resume, UCP and alternative clients with the same commerce policy or disable them during P3/P4.
- **Medusa API and Admin.** Native workflows mutate product, price, stock, cart, order, payment, refund and fulfillment. Custom module-owned state covers florist catalogue, delivery and operations, CMS and engagement. Admin routes/widgets link to native records. Configure native optional RBAC and Audit where supported and verify the endpoint/role matrix, including draft/order edits, API keys and direct native endpoints. Admit only the owner until access boundaries pass. Custom storefront routes verify actor/cart or guest grant independently of the public sales-channel key.
- **Payments.** Use the official backend Stripe provider and the storefront Stripe Elements wrapper. Expect `/hooks/payment/stripe_stripe` if both config identifiers are `stripe`. Confirm exact event/signature/capture behavior in P1 against the installed package. Verify the provider amount, currency, cart version and permitted status. Medusa v2.23.1's completion workflow documents that its native payment validation omits payment amounts. Keep the official webhook as the single provider entry point. Process business reconciliation through supported events, workflows and idempotent jobs. [Medusa Stripe provider](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe) · [Medusa webhook events](https://docs.medusajs.com/resources/commerce-modules/payment/webhook-events) · [Pinned complete cart flow](https://github.com/medusajs/medusa/blob/v2.23.1/packages/core/core-flows/src/cart/workflows/complete-cart.ts) · [Stripe webhooks](https://docs.stripe.com/webhooks)
- **PostgreSQL and worker.** PostgreSQL is authoritative for commercial facts and custom business state. Medusa worker handles expiry, reconciliation, publishing, notifications and retention. Use Redis-backed event, workflow, caching and locking capabilities supported by the pinned version. Use idempotency and durable facts across retries and restart. Keep Redis and Postgres on internal networks and enforce memory/persistence policies for queues/locks separately from disposable caching workloads. [Medusa deployment guide](https://docs.medusajs.com/learn/deployment/general)
- **Content and search.** CMS publishes validated revisions and updates topic cache tags via authenticated revalidation. Next renders public pages based on valid schedules and canonical routes. Keep price, stock and availability fresh. Extend the existing product search index and InstantSearch adapter, with native projection/reindex events, bounded offsets, facet allowlists and sales-channel filtering. Add ranking and faceting data without multiplying product authority.
- **Reporting and PII.** Report captures/refunds from canonical records. Clearly distinguish captured net, discounts, tax, delivery and gross/order values. Define business day with Melbourne timezone and record timezone basis. Use structured and redacted event metadata, explicit projections for print/export, short-lived signed data access where relevant, rate limits, and role/field-level controls. Ensure anonymous gifts suppress sender identity in recipient-facing output.

## Checkout state and recovery

1. Resolve delivery quote from native cart merchandise/discount data, normalized destination or pickup location, business date, current rules, slots and eligible stock locations. The response has amount, currency, quote version, expiry and reason codes. A new total requires buyer reacceptance before session confirmation.
2. Authorize the cart actor. Place an idempotent capacity hold and verify native stock before payment initiation. Store quote, selected native shipping method, current cart fingerprint and a durable checkout attempt. Block stale sessions and invalidate attempts on meaningful cart mutations. Reject invalid direct completion through a pinned-version workflow guard.
3. Drive native Stripe authentication and native cart/order workflow. P1/P4 must prove authorization/capture order, native inventory reservations and all completion paths including official webhooks. Use the native `validate`, `beforePaymentAuthorization` and `orderCreated` hooks where their invocation point and execution semantics meet the contract.
4. Commit a booking and immutable order snapshot exactly once when the order/eligible payment state and valid hold are proven. Capture through the native payment flow according to the tested policy. Gate confirmation, notifications and prep until required facts converge. Retries return the same attempt/order state.
5. On uncertain payment, hold in adjudication until provider outcome or bounded cancellation/reconciliation. Use durable pending/exception records and alert staff. Reconcile without a duplicate capture or fulfillment. Safely retry order/booking where possible, void authorization or refund a capture if the order cannot be honored. Handle late and out-of-order events from authoritative facts, with no automatic overbooking.
6. On cancellation, native refund/cancel/fulfillment workflows plus booking policy decide capacity disposition. History preserves the original quote and records reschedule, fulfillment exception and financial adjustments separately.

## API boundary proposals

| Surface | Contract and access |
|---|---|
| `POST /store/florist/availability` | Bounded date range and known cart/variant, destination or pickup. Public results omit private details. Cart-specific request requires its session. |
| `POST /store/florist/carts/:id/details` | Session/owner, typed valid recipient/collector and line choices, optimistic cart details version. |
| `POST /store/florist/carts/:id/prepare` | Session/owner and retry key. Returns current attempt or quote conflict. Native totals are authoritative. |
| `GET /store/content/:handle` | Public published revision only, safe response shape and bounded cache. |
| `POST /store/{enquiries,newsletter,reviews}` | Schema and size controls, rate and spam checks, consent and review ownership/token checks as applicable. |
| `/admin/florist/*`, `/admin/content/*` | Individual staff authentication, deny-by-default resource/operation policies, restricted projections and auditable mutations. |
| Official Stripe hook | Verify raw body/signature per the official provider. No staff barrier on webhook. No caching and no startup secret fallback. |

Use standard HTTP errors and machine-readable reason codes including `ZONE_UNSUPPORTED`, `DATE_UNAVAILABLE`, `CUTOFF_PASSED`, `CAPACITY_FULL`, `QUOTE_CHANGED`, and `STOCK_UNAVAILABLE`. Document concrete shapes, limits and idempotency in `docs/API.md` during implementation.

## Implemented application boundaries

The current code uses three custom Medusa modules for florist catalogue, fulfillment and content, with the review, enquiry and notification models in the content module. The Next storefront remains separate. It uses native Medusa products, shipping methods, cart and payment workflows. A signed grant guards payment preparation and completion on the configured florist channel. Orders in that channel require an authenticated owner or a valid confirmation grant. Next and Caddy block alternate checkout routes in the scoped deployment.

The worker reconciles native orders with their stored booking and handles the transactional outbox. The current design keeps unresolved capacity exceptions allocated for owner review and uses one stock location per scoped sales channel. The calculated-rate provider passes the reviewed florist fee through the native shipping workflow. Fixed-price options must match the florist quote. See [API contracts](API.md), [current scope](FEATURE_MATRIX.md) and [verification](TEST_REPORT.md).

Pickup checkout requests the collector's name and phone, purchaser email and billing address. The native fulfillment address uses the configured shop address. Pickup booking and payment validate the address against the native location.

## Hostinger target

Caddy terminates TLS and exposes the storefront hostname and API subdomain, with Admin at API `/app`. Consider staff access controls scoped to Admin/API operations, preserving public Store API and signed provider hooks. Only Caddy service ports are public, with restricted SSH for ops. Strip untrusted forwarding headers and set exact CORS, CSP, HSTS after TLS verification, rate controls and authorization. The application, worker, PostgreSQL and Redis are private services. CI builds pinned images and a one-shot migration job runs before app rollout. Stage backup/restore, test SMTP/API email and object storage domain policies. A single VPS is one failure domain. Choose plan and region after merchant approval, actual availability and measured Melbourne latency. [Hostinger database support](https://www.hostinger.com/support/which-databases-and-data-tools-are-supported-at-hostinger/) · [Hostinger VPS locations](https://www.hostinger.com/support/1583267-where-are-hostinger-servers-located/)
