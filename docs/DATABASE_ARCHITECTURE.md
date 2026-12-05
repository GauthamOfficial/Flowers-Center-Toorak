# Database architecture

PostgreSQL is the source of truth. This is a logical design for subsequent phases. Generate versioned Medusa model/module migrations and supported links during each slice. Validate all physical names, relations and constraints against its installed APIs.

`florist_product_profile` has a unique active `product_id` and an inverse read-only Medusa link. It stores bounded, typed label arrays, native gift variant IDs and gift-only availability. Native cart and order line metadata carries the gift group and line role. Native variants, prices and inventory continue to determine the order amounts. The development AU seed and migration both preserve existing native commerce records.

`florist_reservation` stores the quote snapshot, delivery details and cancellation recovery record. Native order shipping addresses hold the recipient's address, including company and unit or ward. `florist_subscription` retains consent version and lifecycle timestamps and enforces one pending or confirmed record per normalized email. Newsletter confirmations use the existing `florist_notice` outbox. Preparation sheets, labels and exports read the booking and native order records on request.

## Ownership and relationships

```mermaid
erDiagram
  NATIVE_PRODUCT ||--o| FLORIST_PROFILE : describes
  FLORIST_PROFILE ||--o{ ADDON_ASSOCIATION : permits
  NATIVE_VARIANT ||--o{ ADDON_ASSOCIATION : supplies
  NATIVE_LOCATION ||--o{ FULFILLMENT_SCHEDULE : operates
  DELIVERY_ZONE ||--o{ ZONE_RULE_VERSION : publishes
  FULFILLMENT_SCHEDULE ||--o{ SCHEDULE_OVERRIDE : overrides
  NATIVE_LOCATION ||--o{ CAPACITY_BUCKET : budgets
  CAPACITY_BUCKET ||--o{ CAPACITY_ALLOCATION : reserves
  NATIVE_CART ||--o| FLORIST_CART_DETAILS : extends
  FLORIST_CART_DETAILS ||--o{ CHECKOUT_ATTEMPT : prepares
  CHECKOUT_ATTEMPT ||--o| CAPACITY_HOLD : owns
  CAPACITY_HOLD ||--|{ CAPACITY_ALLOCATION : contains
  CAPACITY_HOLD ||--o| BOOKING : commits
  NATIVE_ORDER ||--o| FLORIST_ORDER_DETAILS : snapshots
  FLORIST_ORDER_DETAILS ||--o| BOOKING : books
  CONTENT_PAGE ||--o{ CONTENT_REVISION : revisions
  CONTENT_REVISION ||--o{ MEDIA_USAGE : references
  MEDIA_ASSET ||--o{ MEDIA_USAGE : appears
```

Native product, variant, price, currency, promo, inventory/reservation, region, fulfillment, tax, user, customer, cart, order and payment tables stay in Medusa modules. Reference them through supported links or stable IDs with explicit workflow validation. Use local foreign keys within a custom module where supported. Never cascade operational snapshots or financial records on native soft-delete. Index each link traversal based on actual cardinality and query plan.

| Proposed owner | Entities, constraints and indexes |
|---|---|
| Florist catalogue | `florist_product_profile` one per product, typed care/substitution/lead-time and supported attributes. `catalogue_attribute` and value/assignment records index attribute and product. `addon_association` links parent with variant, unique by parent scope and variant, with nonnegative limits and stable order. Link curated memberships `(group_id, product_id)` uniquely where native Collections cardinality is insufficient. Pricing and purchase inventory remain native. |
| Florist fulfillment rules | `delivery_zone`, `zone_rule_version`, normalized postcode/suburb matching and location links. Four-digit postcode is text. Index active zone version and lookup by normalized postcode, suburb and state. Require valid date ranges, nonnegative fees and thresholds. Validate exact/partial overlaps and tied priorities on draft preview and atomically on publish. `fulfillment_schedule` by location/method/zone/weekday and `schedule_override` by scope/local date. Version edits alongside offers. |
| Florist fulfillment capacity | `capacity_bucket` scoped by location, local day, method and explicit bucket key. Enforce uniqueness across scope and `held + committed <= maximum` with nonnegative counters. `capacity_hold` unique by attempt, partial uniqueness for active cart hold per sale context, indexed by state and expiry. `capacity_allocation` unique by hold and bucket. `booking` unique by native order and committed hold. Index calendar by date/location/method/status and order link. |
| Cart/order details | `florist_cart_details` unique by cart, versioned selection and restricted address/contact, terms and recipient. `florist_cart_item_details` scoped to cart line/group, parent/add-on relationships enforced. `checkout_attempt` unique by cart and request key with scoped payment/session identifier when present. `florist_order_details` unique by order. Snapshot confirmed location, quote, original amounts/rule versions, policy version and minimal gift/recipient data. Track operational status independently of native payment/fulfillment. Guest grants store hashed random tokens, expiry and scope. |
| Florist operations | `operational_event` typed transition and actor metadata with unique semantic dedupe keys. `payment_reconciliation` unique business/provider reference as appropriate. `processed_event` uniqueness by provider/event and claim/finish state. `notification_outbox` unique by business event/recipient category/template, with retry index on state and next attempt. Keep capture/refund amount and payment event identifiers for matching and audit with no raw card data or webhook body retention. |
| Florist content | `site_settings`, `navigation_menu` and typed revision-controlled nodes. `content_page` unique by locale and active canonical handle, with draft/published revision references. `content_revision` unique per page/revision sequence, validated typed blocks and SEO. Index due publication. `media_asset` with approved object key, alt text and focal point; `media_usage` indexes asset and owning revision. `redirect` unique source path per locale with safe validation and loop checks. |
| Florist engagement | `review` rating 1–5, moderation and optional verified native order line link, unique permitted review entitlement. Index approved products/date. `enquiry` with type, status/assignment and retention timestamps. `newsletter_consent` append-only consent evidence and minimal suppression state. Separate private data from public aggregates and searchable content. |

## Concurrency and money

- Compare business cutoff in `Australia/Melbourne`. Use PostgreSQL `date` for selected day, timezone identifier for the calendar, UTC timestamps for events, and resolved UTC starts/ends for pickup slots where necessary. Distinguish repeated DST times by offset or reject unresolved slots at configuration. Tests cover closure precedence, ambiguity, DST and midnight.
- Acquire required day and pickup buckets in stable order within one database transaction and check remaining units before incrementing held counts. Use transactional module APIs and constraints. Hold state changes, allocation deltas and booking row writes form one local transaction. Commit decrements held and increments committed by the same units. Late provider activity can keep an attempt in adjudication. Mutating a bucket below already allocated units is rejected. Event DDL and outbox entries commit with the custom changes they represent. No network calls occur while database row locks are held.
- Use Medusa's pinned currency and BigNumber semantics for business calculations, with explicit recorded currency and rounding. Persist business quote amounts using precise decimal or integer minor-unit snapshots with explicit units. Compare against authoritative native calculated totals and provider minor units at the integration boundary. Never compute the shipping charge, discount or tax independently in the storefront.
- Create native links and data through Medusa workflows and record the boundary between native workflow compensation and custom transactions. A cross-module saga relies on durable attempt state and stable external IDs. Idempotent workers can reconstruct unfinished operations after restart. Reconcile orphaned attempts, spent holds, bookings and provider state without mutating financial history.

## Implemented local schema

| Module | Persisted models and integrity |
|---|---|
| Florist catalogue | `florist_product_profile` is linked to a native product and stores typed florist attributes, care text, lead time and approved native variant references. |
| Florist fulfillment | `florist_service_rule`, `florist_date_override` and `florist_reservation`. Reservations persist a Melbourne date string, quote, fingerprint, slot and position. Active reservations have unique cart and rule/date/position constraints. A booked row links the unique native order. |
| Florist content | `florist_page` points to draft and published `florist_page_revision` rows. Enquiries record status and consent time. Reviews enforce one row per native order line and store moderation state. `florist_notice` uses a unique business event key, status and next-attempt index. |
| Medusa native modules | Own the authoritative product, price, stock, cart, order and payment records. The storefront issues expiring stateless HMAC grants in HttpOnly cookies. |

The implementation uses Medusa locks and database uniqueness for capacity and durable reservation exceptions. The original reservation row holds the final booking. The target design includes expanded finance, media, marketing and operational records still open in the [feature matrix](FEATURE_MATRIX.md).

## Rollout and lifecycle

1. **P1** adds catalogue/profile links and guarded AU seed. Establish migration replay from clean and seeded databases. Keep starter migration history intact and document synthetic data handling per environment.
2. **P3/P4** add rules, holds, attempts, bookings and custom operations. Add columns/links in compatible order, then backfill explicit states. Enable florist checkout only once negative tests prove all relevant entry-point checks. Historical native orders remain readable when florist links are absent.
3. **P5** adds content and engagement. Publish revisions from validated drafts and retain rollback references. Add searchable/faceted projections with rebuild commands and stable pagination. Process media archive/deletion only after reference checks, including active drafts and approved rollback history.
4. **P7** test backup, apply/reapply, schema compatibility and restore on isolated staging. Include offsite encrypted DB and media recovery and Redis durability where needed. Preserve paid-order and reconciliation facts during rollback. Retain or redact cart, guest grants, enquiries and recipient contact according to merchant-approved policy. Delete unenrolled drafts/expired grants with audited, restart-safe jobs and maintain suppression and financial history as applicable.
