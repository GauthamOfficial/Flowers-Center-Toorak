# Product Requirements Document (PRD)
## Premium Florist E-commerce Platform — Flowers Center Toorak

| Field | Specification |
|---|---|
| Version | 1.0 — implementation baseline / pending merchant sign-off |
| Date | 2026-12-01 |
| Product | Premium Australian florist storefront and merchant administration |
| Project owner | Client / merchant |
| Implementation | Codex-assisted development using official Medusa DTC Starter |
| Reference | https://www.victoriawhitelaw.com.au/collections/flower-delivery-south-yarra |
| Target market | Melbourne, Victoria, Australia |
| Storefront locale | en-AU |
| Store currency | AUD |
| Business timezone | Australia/Melbourne (IANA timezone, daylight-saving aware) |
| Hosting | Hostinger VPS (assumption: “hosting her” means Hostinger) |
| Payment | Merchant-owned Stripe Australia account |

> This document is the source of truth for implementation scope, not a claim that the software has already been built or tested. The working business name and locality come from the project discussion and must be confirmed before publication. All merchant-specific data, policies, prices, schedules and licensing decisions remain subject to approval. The reference is a functional and aesthetic benchmark, not a source of assets, code, copy, reviews or branding to reproduce.

## 1. Instructions for Codex

1. Read this PRD, the repository's `AGENTS.md`, `README.md`, package manifests, lockfile, app configuration, existing tests and relevant version-matched Medusa documentation before modifying code. Preserve upstream agent instructions. If necessary create scoped supplementary instructions rather than overwriting upstream guidance.
2. Use https://github.com/medusajs/dtc-starter as the baseline. Pin a reviewed commit and compatible versions; record the commit hash, package manager, runtime versions, license and baseline test results in `docs/BASELINE.md`. Use a private client repository and preserve license notices. Do not use an archived starter or Medusa v1 tutorials.
3. First produce `docs/IMPLEMENTATION_PLAN.md`, `docs/FEATURE_MATRIX.md` and `docs/DECISIONS.md`: for each requirement ID below record native functionality, extension or new implementation, dependencies, affected files, migration, tests and status. Identify incompatible assumptions and unknowns. Do not start broad rewrites. Proceed in the phases in section 18, with a review gate after each phase. Ask one focused question at a time only when a decision blocks safe implementation; otherwise use documented development-only defaults.
4. Reuse existing Medusa commerce modules and storefront flows. Do not implement parallel product, price, inventory, cart, order or payment engines. Use modules, module links, workflows, validated routes, subscribers and supported Admin extensions. Do not edit installed dependencies or fork Medusa core unless separately approved.
5. Implement vertical slices: data model + migration + validated backend + Admin form + storefront + tests. A visible button or mock screen is not a completed feature. All commercial rules must be enforced server-side.
6. Do not purchase services, create live charges, deploy to production, delete existing data, rotate secrets or run destructive migrations without explicit approval. Use Stripe test mode and synthetic data. Never expose secrets in prompts, logs, code, screenshots or Git. Never fetch competitor assets for reuse.
7. Keep changes small and reviewable. Use TypeScript strict typing where compatible, existing code conventions, package scripts, deterministic tests and documented migrations. Do not suppress failing tests or substitute fake payment/fulfillment success. Update `docs/PROGRESS.md` with completed IDs, tests executed, issues, decisions and next tasks after each phase.
8. When upstream behavior differs from this PRD, preserve the business acceptance criteria, document the alternative and use supported APIs. Suggested routes, entities and folder names are conceptual until checked against the pinned version.

## 2. Product vision and goals

Build an elegant, fast, mobile-first florist store with a reliable purchase experience and merchant-friendly administration. Customers can discover flowers, customize arrangements, add gifts, schedule local delivery or pickup, pay online and receive order updates. The merchant can manage virtually all day-to-day commercial and editorial information without a developer, deployment or direct database editing.

Success measures (targets, not guaranteed outcomes):

- Complete a guest purchase from product selection to confirmed payment and delivery booking on mobile and desktop.
- Merchant can add a product, change prices, create categories, edit the homepage, configure a delivery zone and block a date independently after onboarding.
- No accepted order with invalid price, invalid stock, unavailable delivery date or unsupported destination; duplicate payment events must not produce duplicate orders or bookings.
- Public product and collection pages target p75 LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1 when sufficient real-user data exists; use staging lab measurements before launch.
- WCAG 2.2 AA accessibility target for primary journeys; no critical known accessibility defects at launch.
- Merchant owns domain, business data, Stripe account and hosting access; implementation is documented and recoverable.

## 3. Scope and reference parity

The public reference was inspected on 2026-12-01. Observed patterns include multi-level shopping navigation (occasions, flower types, price bands and seasonal ranges), sorting and filtering, product sizes, stock and pickup information, ratings, floral gifts, same-day delivery messaging, local landing pages, newsletter, blog, wedding/event/corporate services, workshops and orchid subscription enquiries/offers. Its published same-day cutoff is 4 pm; this is **not** a confirmed policy of this client. Exact checkout behavior, private integrations and back-office settings were not inspected.

| Area | Target scope | Implementation |
|---|---|---|
| Commerce | Catalogue, variants, prices, inventory, promotions, carts, orders, accounts, returns/refunds | Native Medusa + storefront customization |
| Discovery | Mega menu, search, filters, categories, collections, curated sections, sorting | Native where possible + indexed/filterable attributes |
| Florist ordering | Size, color preferences where permitted, gifts, card message, recipient, delivery/pickup date, postcode rules, seasonal substitution | Custom extensions |
| Merchant tools | Content, delivery calendar, operational dashboard, reporting, catalogue controls, roles, media | Medusa Admin + custom modules/routes/widgets |
| Editorial | Home, about, contact, FAQs, policies, blog, local SEO, services, seasonal pages, careers, newsletter | Custom lightweight structured CMS |
| Services | Weddings, corporate, bereavement, events, styling, workshops, recurring flowers | Configurable pages and enquiry flows; paid/recurring booking mode conditional on business approval |
| Social proof | Genuine reviews, rating summary and testimonials | Custom review module or approved provider |
| Payments | Stripe, payment reconciliation, partial/full refund | Official payment provider + operations extensions |
| Deployment | Storefront, API, admin, database, worker, Redis, SSL, backup/restore, monitoring | Hostinger VPS + approved external storage/email |

Full public functional parity is the goal. Do not copy competitor product names, original descriptions, trademarks, images, testimonials, proprietary layout files, pricing or policies. Only client-approved material is published. Optional capabilities with unresolved commercial/legal prerequisites must be developed as disabled feature flags or explicitly deferred with approval, not silently omitted or presented as functioning.

Out of scope unless separately approved: multi-vendor marketplace, native mobile apps, live courier GPS/routing, ERP/POS synchronization, AI recommendation engine, international shipping, automatic purchase of supplier stock, arbitrary merchant HTML/JS injection and pixel-for-pixel cloning. Multiple stock/pickup locations are supported; launch may use one. Recurring billing and ticketed workshops are conditional, see section 12.

## 4. Users and permissions

| Persona | Main needs |
|---|---|
| Guest gift buyer | Fast purchase without account, different sender and recipient, card and date |
| Registered buyer | Order history, saved addresses, checkout, communication preferences |
| Merchant owner | Full business configuration, catalogue, content, order management, reports, staff access |
| Store manager | Products, inventory, delivery rules, daily order calendar and fulfillment |
| Florist / fulfillment staff | Preparation queue, arrangement specifications, card printing, packing and handoff |
| Customer service | Orders, customer communication, approved changes/cancellations, restricted refunds |
| Content editor | Pages, menus, images, campaigns, blog and SEO; no customer or payment data by default |
| Finance staff | Orders, payment/reconciliation reports and authorized refunds; no secret access |

Use native Medusa access controls if sufficient for the pinned version; otherwise add explicit authorization policies and enforced permissions for all affected native and custom endpoints (or restrict sensitive operations to owner-only until enforcement is proven). Do not assume hiding a menu grants security. Never create a limited staff role that can bypass restrictions by directly calling native Admin APIs. Deny by default, test role/ownership boundaries, audit sensitive actions. Staff logins must be individual; require strong passwords and MFA via supported identity solution or compensating access controls; owner approves account provisioning and removal.

## 5. Architecture and technical stack

- Official Medusa v2 DTC Starter monorepo, `apps/backend` and `apps/storefront`, pnpm workspaces/Turborepo as provided. Use compatible TypeScript, Next.js (App Router if baseline uses it), React and Tailwind CSS. Reuse accessible UI primitives; Shadcn/ui is optional for storefront only, not a replacement for native Admin UI.
- Current upstream README lists Node.js 22.22+, PostgreSQL 15+, pnpm 10+; verify actual pinned requirements and runtime support. Pin tested versions with lockfile; no uncontrolled `latest` container tags.
- PostgreSQL: canonical commerce and custom business data. Redis: production event bus, workflow engine, caching and locking as supported by the pinned version. Separate server and worker processes; worker must not expose a public port.
- Medusa Admin: extend using `src/admin/routes` and `src/admin/widgets` and documented Medusa UI/SDK. Prefer an integrated merchant control center rather than a second admin app. Use a custom dashboard only after documenting why native extensions cannot meet a requirement.
- Stripe via Medusa's official Stripe module provider with the merchant's own Australian account; Stripe.js/Elements in supported storefront checkout. No card PAN/CVC storage. No parallel Stripe Checkout or custom PaymentIntent engine.
- Production assets: S3-compatible object storage through Medusa file provider (external account, e.g. AWS S3 or approved equivalent). Local filesystem only for development. Transactional email via an approved provider (proposed Resend or equivalent) with verified sender domain. Both external services require client approval and may cost extra.
- Hostinger VPS: Docker Engine + Compose, Ubuntu LTS supported by Hostinger, reverse proxy (Nginx or Caddy; choose and document one), TLS, persistent database/Redis volumes, off-server encrypted backups. Frontend, API/admin, worker, PostgreSQL and Redis run on this VPS initially. A CDN may be used for public media; never cache personalized checkout/admin responses.
- Search: begin with native Medusa search capabilities if sufficient; otherwise implement PostgreSQL-backed indexed search and filter endpoints. Introduce external search only if measured performance requires it. Use pagination, deterministic sorting and indexes; do not fetch every product into the browser.
- Integrations: use provider adapters for email, media, optional maps/address suggestions and optional analytics. No integration secrets editable through general content forms. The app must remain usable when optional analytics/maps fail.

```mermaid
flowchart TD
  U[Customers] --> P[HTTPS reverse proxy]
  S[Merchant staff] --> P
  P --> F[Next.js storefront]
  P --> B[Medusa API and Admin]
  F --> B
  B --> D[(PostgreSQL)]
  B --> R[(Redis)]
  W[Medusa worker] --> D
  W --> R
  B --> T[Stripe]
  T -->|Verified webhooks| B
  B --> M[S3-compatible media]
  W --> E[Transactional email]
  D --> K[Encrypted offsite backups]
```

Proposed endpoints: `https://<client-domain>` for storefront, `https://api.<client-domain>` for backend and `https://api.<client-domain>/app` for Admin. Confirm actual routing in the pinned starter. Do not expose DB/Redis publicly. Configure exact CORS origins, cookies, auth and allowed hostnames; webhook access must remain reachable without staff login while retaining signature verification.

## 6. Storefront functional requirements

### SF-01 — Global navigation and homepage

- Announcement bar, contact shortcut, store hours, original logo, desktop mega menu, accessible mobile navigation, search, account entry and cart badge/drawer.
- Homepage sections (all editable and reorderable): hero image/video and CTA, shop-by-occasion, category tiles, seasonal collection, featured/best sellers, featured product, editorial split-image story, service cards, customer reviews, local delivery coverage, gift products, care tips/blog, trust/service benefits, newsletter and footer.
- Support optional section visibility, desktop/mobile images, focal point, order, text, CTA link, alt text and scheduled campaign visibility. Safe predefined section types, not arbitrary executable HTML.
- Dynamic announcement of same-day availability derived from live delivery rules, not stale marketing text; avoid unconditional guarantees if destination or capacity is unknown.

### SF-02 — Catalogue, collections and search

- Shop all, categories/subcategories, manual collections and rule-driven merchandising where needed; products can appear in multiple occasions and collections. Editable handles, cover images, descriptions, SEO fields and order.
- Browse by occasion (birthday, anniversary, sympathy, congratulations, thank you, get well, new baby, thinking of you, graduation and other merchant-defined values), flower type, gifts/plants, seasonal ranges, price bands and best sellers. No hard-coded taxonomy beyond initial examples.
- Filter by flower type, occasion, color, price range, stock availability and configurable attributes. Include result counts, active chips, clear filters, mobile drawer, pagination and empty states. URL parameters preserve filters; accessible price inputs. Sort featured, relevance, best-selling (paid/non-cancelled units over documented window), price asc/desc, name asc/desc and newest/oldest.
- Search product titles, descriptions, SKU where appropriate, flower type, occasion and tags; keyboard-accessible suggestions and results. Debounce requests, sanitize inputs, no unbounded query. Only published products available to public sales channel are shown.
- Product cards: licensed image, title, price or accurate “from” minimum purchasable variant price, stock/sale labels, genuine ratings when present, quick view/choose options. Never bypass required florist choices with quick-add.

### SF-03 — Product detail and personalization

- Gallery with zoom, thumbnails, mobile swipe, optional video, variant-specific image, accessible alt text. Display current AUD price, stock/lead-time status, available bouquet sizes and variant labels (e.g. Standard/Deluxe/Premium are configurable, not fixed).
- Merchant can define structured flower attributes, occasion, size descriptions, care instructions, composition, seasonal substitutions, packaging, suggested products and SKU. Display pictured size and natural seasonal variability clearly.
- Optional color preferences, custom requests, anonymous sender, card greeting (configurable length, default 250 characters), add-on gifts, chocolates, vase/wrap options. Distinguish requests from guaranteed variant choices. Price-bearing choices must map to actual Medusa variants/items, never a client-supplied amount.
- Show delivery/pickup selector and availability for entered suburb/postcode, date and location; pickup time slots where applicable. If selection starts on PDP, persist it to the cart, then validate again at checkout. One fulfillment destination/date/method per order for baseline; incompatible additional items require a clear choice to change the booking or create separate orders. No silent replacement of delivery choices.
- Display related products, delivery details, care/substitution policy, approved reviews and pickup location availability. Validate product, variant, add-ons and lead time before adding to cart.

### SF-04 — Cart and checkout

- Cart drawer and full cart: edit quantity, remove items/add-ons, apply native promo codes, show gift messages and fulfillment details, update delivery choice, provide visible errors and recovery. Cart persists across refresh; guest cart protected by secure session mechanism; merge on login without losing gift/booking information.
- Guest checkout required; account creation optional. Fields: purchaser name, email, phone; recipient name, phone if necessary, business/hospital/hotel name, ward/room/unit, street, suburb, state, postcode, access instructions, safe-drop permission and preferred time notes. Separate billing and delivery contact/address. Use Australian address format. Do not collect unnecessary sensitive information.
- For pickup: location, valid date/time, collector name/contact, clear collection instructions. No delivery address required beyond payment/billing needs. Support separate sender and collector.
- Order review includes exact items, add-ons, discounts, taxes as applicable, delivery fee, total AUD, date and chosen fulfillment method, cancellation/substitution policy and mandatory terms acknowledgment. Marketing opt-in is separate and optional. Do not show a guaranteed exact arrival time unless business rules explicitly support it.
- Stripe test/live integration, loading state, 3DS authentication, retry, failure/cancellation recovery and accessible validation. Disable double-submit and make completion idempotent. Redirect success page must look up authoritative order/payment state; show pending rather than claim success if unsettled. Guest order links must be unguessable, expire as appropriate and disclose only necessary data.

### SF-05 — Customer account and after-sales

- Sign up, sign in, password reset, profile, saved addresses, order history/detail, consent preferences and support contact. Ownership checks on all order/address endpoints. Do not require recipient to create an account.
- Order confirmation with order number, date, destination/pickup summary and next steps; subsequent preparation, ready-for-pickup, dispatch, completion, cancellation/refund and delivery-exception updates as applicable.
- Customer may request a change or cancellation through support form or approved account flow. Do not promise automatic cancellation after preparation. Public tracking via authenticated account or secure token, not sequential order IDs.

## 7. Florist delivery and pickup engine (critical)

### FL-01 — Merchant-defined service areas and pricing

- Admin manages named zones, normalized four-digit postcodes, optional suburb mappings (postcode alone may be ambiguous), state, eligible location(s), delivery fee, minimum order, free-delivery threshold, active dates, delivery windows and priority. Validate duplicates/overlap and show rule conflicts before saving. Exact postcode/suburb match takes priority according to a documented deterministic rule; reject ambiguous matches. Never default unsupported postcodes to free delivery.
- Support per-zone or day-specific surcharge, pickup free/fee configuration, local delivery vs pickup availability, lead times and minimum basket policies. Document whether thresholds use discounted merchandise subtotal before tax/shipping and apply consistently; merchant approves policy. All amounts calculated server-side using the pinned Medusa money representation and explicit conversion to Stripe minor units at provider boundary; never use floating-point price arithmetic.
- Support location-specific inventory and fulfillment assignment. Use native stock locations/shipping options when possible, with custom fulfillment provider/rules for quote calculation. Do not invent a second shipping total.
- Admin can preview a delivery quote for postcode/suburb/date/cart amount before publication. Store versioned quote details on orders so future edits cannot change historical totals.

### FL-02 — Calendar, lead times and capacity

- Use `Australia/Melbourne` for business dates, cutoff comparison, calendar and emails; store timestamps in UTC, selected local date as date-only and timezone separately. Test DST transition days, weekends, midnight and server timezone mismatch.
- Configurable weekly schedules, opening hours, delivery windows, same-day cutoff per zone/day/location, pickup prep lead time, booking horizon, public holiday/special closure dates and seasonal overrides. Client may set a 4 pm cutoff if desired; development seed uses a clearly labeled example only. Use strict `now < cutoff` for same-day eligibility unless merchant approves another boundary.
- Capacity limits per location/date/method and per pickup slot, plus optional product-specific lead times and blackout dates. Distinguish sold-out stock from fully booked delivery. Allow authorized manual capacity adjustment with audit, not unsafe automatic overbooking.
- Precedence: inactive zone/location or product incompatibility -> hard closure/blackout -> calendar override -> regular schedule -> lead time/cutoff -> stock/capacity -> available. Document override conflicts and show actionable reason codes.
- Availability endpoint returns eligible dates/slots, quotes, reasons, rule version and expiration. Frontend cannot create availability. Recompute at checkout, payment preparation and order finalization; reject expired or changed quote with clear recovery.

### FL-03 — Reservation integrity and checkout lifecycle

- Implement expiring delivery capacity holds associated with cart/checkout attempt. Use database transactions/atomic conditional updates and uniqueness constraints to prevent concurrent overselling; coordinate with Medusa workflows/locking and native inventory reservations. Never rely on a process-local mutex. Lock consistently and avoid long locks around network calls.
- Reserve capacity and revalidate native stock before starting payment. On successful authorized/captured payment and order creation, convert hold to committed booking exactly once. On cancellation/failed checkout release it safely; expiry worker handles abandoned sessions. A pending authentication or asynchronous payment must not cause silent release while a charge can still succeed; document bounded timeout and reconciliation/compensation.
- Define the saga for payment authorized/captured but order or slot commit failed: persist durable reconciliation record, retry idempotently, stop duplicate fulfillment, alert staff; if order cannot be honored, void authorization or refund captured funds with auditable reason and notify purchaser. Do not return a false success. Paid orders keep booked capacity even if cutoff passes after a valid hold; expired holds must revalidate, not be retroactively accepted.
- Prevent out-of-order events, duplicate checkout submissions, duplicate booking and double release/refund. Test two buyers competing for last slot/item. Store final fulfillment selection, zone, date, time window, location and policy snapshot against order, not solely ephemeral cart state.

### FL-04 — Fulfillment operations

- Daily calendar/list with filters by date/location/method/status, capacity summary and exceptions. Printable florist preparation sheets, card text and address labels; protect purchaser private details and anonymous-sender flag. CSV export restricted to authorized staff.
- Operational statuses: awaiting payment, confirmed, preparing, ready for pickup or out for delivery, collected/delivered, delivery exception, cancelled. Map to native Medusa payment/order/fulfillment statuses rather than overwrite them; enforce allowed transitions and audit actor/time.
- Support courier handoff details, safe-drop note, delivery attempt, return to shop and re-delivery request. Any extra fee must be explicitly approved and paid through a supported order edit/payment flow, not an unauthorized card charge. Staff can reschedule only after checking capacity and recording customer agreement; communicate changes. No precise time promise unless approved.

## 8. Admin dashboard (primary product differentiator)

### AD-01 — Usability and operations center

Extend Medusa Admin with a merchant-friendly `Florist` area: Today, Delivery Calendar, Fulfillment, Storefront Content, Media, Reviews, Enquiries, Reports and Store Settings. Keep native Products, Collections, Categories, Inventory, Orders, Customers, Promotions and Settings. Add links/widgets to related native records. Use familiar labels, clear field help, confirmations, searchable tables, pagination, bulk actions, accessible forms, image preview, validation and recoverable errors. Avoid asking owner to edit JSON for normal operations.

Today dashboard: today's and tomorrow's paid orders, preparation/pickup/delivery counts, overdue/exception bookings, low stock, revenue and pending refunds, enquiry inbox, quick links to new product and announcement, calendar capacity. Revenue uses captured payments less refunds with explicit date basis/currency; exclude failed payments and distinguish gross sales, net sales, tax, delivery and discounts. No invented analytics.

### AD-02 — Catalogue controls

- Create/edit/archive products; drafts and publication, slug, multiple photos, alt text, SKU, status, variants, configurable size labels, price/sale price, inventory tracking, backorder setting, stock by location, tags, categories, collections, flower attributes, care text, substitution policy, SEO and recommended gifts.
- Native promotion and price-list rules for discounts, scheduled sales and coupon codes; avoid overlapping ambiguous discounts. Product import/export with preview, row validation, SKU-based explicit update vs create, batch limit and error report. No destructive default import behavior.
- Merchant can create, rename, reorder, move, hide and archive categories; prevent cycles, orphaned visible menu links and unexpected product deletion. Collection membership and featured order editable. Preserve redirects after slug changes.

### AD-03 — Site content / lightweight CMS

| Editable content | Controls |
|---|---|
| Branding | Logo/favicon, approved color palette, supported font presets, social links, contact details |
| Navigation | Desktop/mobile menu groups, nested links, order, visibility, collection/page references |
| Homepage | Ordered typed blocks, hero, responsive images, copy, CTA, product/collection selection, campaign schedule |
| Pages | About, contact, service landing pages, FAQ, careers, local delivery pages, policy pages |
| Blog | Posts, categories, tags, author, cover, excerpt, sanitized rich content, publish date and SEO |
| Footer | Store addresses/hours, contact links, policy links, newsletter text, service benefits |
| Media | Upload, preview, search, alt text, focal point, references, safe deletion |
| SEO | Title, description, social image, canonical override subject to validation, index visibility, redirects |
| Messaging | Announcement bar, order email template copy, support contact, substitution notice |

Use typed CMS blocks with validated schemas and safe rich text. Draft/publish/unpublish, preview with expiring authorized link, revision history, rollback, timestamps and actor. Avoid arbitrary custom script/CSS injection. Publishing invalidates relevant storefront cache using authenticated revalidation or bounded TTL; changes visible without redeploy, target within 60 seconds. Price/stock/delivery eligibility bypass stale editorial cache. Deleting referenced media/menu/category requires replacement or archive. Theme controls are constrained to accessible presets; structural layout changes and integrations still require developer work.

### AD-04 — Business configuration and integrations

- Merchant manages locations, operating hours, zones/postcodes/fees, pickup slots, holidays, cutoff, booking horizon, capacity, lead times, gift message limit, add-on assignments, service enquiry routing, policy text, marketing opt-ins and feature visibility. Show before/after values and audit high-impact rule edits.
- Currency/region/tax setup through supported Medusa settings; client/ accountant confirms ABN, GST registration and tax treatment. Do not let routine staff alter financial/legal settings. Integration status page shows health/test status and last successful event, never raw API keys. Secrets are provisioned securely by authorized deployment operator.
- Reviews moderation, genuine verification indicator, response if supported, approved photo rights and no synthetic ratings. Enquiries triage (new/in progress/resolved/spam), notes, assignee, email notification and retention.
- Reports: sales/date range, product/variant sales, average order value, refunds, delivery zones, promotion usage, payment exceptions and capacity utilization; export CSV with field-level access and formula-injection protection. Audit logs for price, rule, staff, refund and content publication changes.

## 9. UI/UX design specification

Visual direction: premium editorial florist boutique, refined and photography-led, inspired by the reference's shopping structure and sophistication while creating distinct client branding. Avoid generic dashboard-style storefront, excessive rounded cards, flashy gradients and heavy animations.

- Proposed design tokens (confirm logo/brand guide): warm ivory `#FAF8F4`, ink `#242421`, muted botanical green `#4D594C`, soft sand `#EAE3D9`, understated rose `#D7B6B0`. Text/button contrast must pass WCAG; decorative colors need not be used for text. CSS variables for colors, spacing, typography and radii. Use properly licensed serif display and readable sans body fonts (e.g. Cormorant Garamond + Inter as provisional candidates); limit font weights and self-host where permitted.
- Generous whitespace, large editorial headings, restrained typography, consistent photo aspect ratios, thin separators, minimal ornament. Full-width hero with legible overlay or text beside image. Collection pages use balanced grid and unobtrusive filters; PDP uses large gallery and clear purchase panel. Mobile 2-column product grid where legible, accessible sticky add-to-cart only when useful, checkout single column on small screens. Desktop 3–4 columns depending on viewport.
- Layout breakpoints around 375, 640, 768, 1024 and 1440px; test 320px without horizontal overflow. Use semantic headings, keyboard navigation, focus rings, dialog focus trap/restore, accessible errors, labels, skip link, contrast, reduced motion and meaningful image alt text. Avoid hover-only navigation. Ensure date picker keyboard and screen-reader support.
- Loading skeletons, empty states, error boundaries, retry controls, no layout shifts, clear stock and shipping feedback. Product imagery must be client-supplied or licensed, not scraped from reference. Image optimization, responsive `sizes`, lazy loading below fold, prioritize hero only, no autoplay audio; media fallback.
- Produce design system/token file and responsive page examples for home, collection, PDP, cart, checkout, account, service page and admin delivery calendar. Merchant approves visual direction before extensive styling.

## 10. Content, services and SEO

### CT-01 — Page inventory

Home; Shop All; category/collection pages; product details; search; cart; checkout; confirmation; account and order history; About; Contact/store information (maps link, hours, directions); delivery coverage and delivery policy; local landing pages (South Yarra, Toorak and other confirmed suburbs); FAQs; refunds/returns; privacy; terms; review page; blog index and post; careers; weddings; events; corporate florals; sympathy/bereavement; seasonal styling; workshops/flower school; recurring flowers/orchids; gift hampers; optional campaign landing pages; 404 and error page. All merchant-relevant services can be toggled; do not claim services or locations the client does not operate.

### CT-02 — Editorial and discoverability

- Server-render/index eligible published pages, descriptive stable paths, metadata, canonical URL, Open Graph, dynamic XML sitemap, robots.txt and breadcrumbs. Exclude cart/checkout/account/admin/drafts, preview URLs and low-value duplicate filter combinations from indexing. Use canonical/redirect strategy for old slugs. Valid structured data (Product/Offer, BreadcrumbList, LocalBusiness where true, Article) derived from published data; ratings only when genuine. Do not promise rich results.
- Local SEO content must be original and useful, with confirmed location/coverage, product selections, delivery details and FAQs; avoid doorway pages and unverified suburb service claims. Consistent business name/address/phone. Client can edit links/meta and preview SEO.
- Newsletter double opt-in or approved explicit consent flow, unsubscribe, consent source/timestamp, suppression list, no automatic marketing enrollment from checkout. Blog content and service pages editable. Analytics optional, consent-aware and no personal/gift details in event payloads.

### CT-03 — Service enquiries

- Configurable service landing pages with gallery, description, FAQ, CTA and form: name, email, phone, event/service type, preferred date, location, estimated budget (optional), guest count where relevant, notes and consent. Store enquiry with status/assignment, send acknowledgment and staff notification. Rate limit and spam prevention; attachments off by default, or validated private upload after approval.
- Workshops may have informational listings and enquiries initially; if client sells places, implement inventory-backed session products (date, capacity, location, attendee data, cancellation terms) and prevent overselling. Do not treat an enquiry as confirmed paid booking.

## 11. Stripe payments, taxes and refunds

### PAY-01 — Payments

- Configure official Stripe provider for AU region, AUD, correct sales channel and supported storefront payment elements. Card payments required; Apple Pay/Google Pay only if supported by the pinned integration, enabled on merchant account, domain verified and tested on eligible devices. Other payment methods require separate approval; disable asynchronous methods until reconciliation/reservation behavior is proven.
- Merchant supplies their own verified Australian Stripe account and bank settlement details directly to Stripe. Use restricted access where supported; test and live credentials/environment separation. No storing or logging raw card data or secrets; use Stripe-hosted payment components. Confirm PCI responsibilities with merchant; no unsupported compliance claims.
- Verify exact webhook path/event requirements against pinned Medusa provider (basic Stripe integration commonly uses `/hooks/payment/stripe_stripe`). Configure signature secret, raw request handling as required by provider, HTTPS, retries, idempotency, event uniqueness and observability. Do not add a second competing payment webhook implementation. Use official provider/workflow and add reconciliation/audit hooks only where needed.
- Choose documented automatic capture at confirmed order or supported authorize-then-capture policy after testing; baseline preference is immediate capture for confirmed online purchases. Do not capture twice. Authoritative payment state comes from validated provider/backend, never the client redirect. Validate amount/currency/order mapping. Stripe event replay and browser double-click must not create duplicate payments/orders.
- Handle failed/declined payment, 3DS, cancelled flow, pending webhook, timeouts, duplicate/out-of-order webhook, partial/full refund, cancellation after authorization and payment succeeded but order failed. Reconciliation job identifies mismatches; owner-only recovery with audit. No payment secrets in admin client bundles.

### PAY-02 — Tax, price and consumer policies

- Configure Medusa native tax/region rules with accountant-confirmed GST status. Australian consumer-facing prices include applicable GST and unavoidable charges; display destination-dependent delivery charges as soon as known and before payment. Use explicit currency and accurate totals. No invented tax rate or ABN in production. Verify minor-unit conversion with test cases for discounts, partial refunds and tax rounding.
- Receipts/order confirmations and tax invoices as applicable with merchant-approved business identifiers and tax breakdown. Refunds via native Medusa/Stripe flow; support full/partial authorized refund, reason, audit, customer notice, idempotency and reconciliation. Inventory/capacity release follows cancellation/fulfillment policy, not blindly every refund.
- Merchant-approved terms, delivery, privacy, seasonal substitution and refund policies must preserve Australian Consumer Law rights (including applicable consumer guarantees for perishable goods). No blanket “no refunds” rule that overrides statutory remedies. Confirm privacy, retention, cross-border hosting and marketing requirements with merchant/adviser; not legal advice.

## 12. Conditional features: gifts, alcohol, subscriptions and workshops

- Gift add-ons/hamper products are native products or linked variants with independent inventory, eligibility and pricing. Parent-child line linkage preserves removal, quantity and personalization rules. Merchant configures which add-ons can be purchased standalone. Gift wrap and card options visible and priced accurately.
- The reference sells alcohol-containing gifts; the client has not confirmed selling alcohol or appropriate licensing. Build generic gift product support, keep alcohol sales disabled until licensing, merchant/payment provider acceptance, required age checks, delivery handoff and jurisdiction-specific rules are professionally confirmed. Do not seed alcohol as live purchasable stock.
- Recurring flower/plant services: configurable page and enquiry flow required. If merchant approves automatic recurring billing, extend using supported Medusa subscription recipe/Stripe Billing with explicit schedule, price, renewal, cancellation, payment failure, consent and capacity/stock strategy. Separate subscription billing lifecycle from ordinary checkout; Medusa standard Stripe provider does not itself implement subscriptions. Build/test only after approval; do not claim automatic recurring payments are delivered by the enquiry form.
- Paid workshop seats: conditional feature as CT-03. Use existing product/inventory checkout where suitable and document cancellation/attendee handling. Gift cards, loyalty and advanced marketing automation require explicit merchant scope; no claim of reference parity for unobserved private features.

## 13. Data model and integration contracts

Keep native Medusa Product, Variant, Price, Inventory, Stock Location, Category, Collection, Customer, Cart, Order, Payment, Fulfillment, Promotion and Tax records authoritative. Extend with typed data models and links; avoid duplicating native records or embedding operational state in unvalidated metadata. Metadata is acceptable only for lightweight immutable snapshots where documented and validated.

| Custom entity (conceptual) | Important fields / constraints |
|---|---|
| FloristProductProfile | product link, attributes, lead-time, substitution, care, add-on policy, published flags |
| AddonAssociation | parent product/collection, add-on variant link, limits, eligibility, display order |
| DeliveryZone / ZoneRule | name, postcode/suburb mapping, location, fee, min/free thresholds, priority, active version |
| FulfillmentSchedule / Override | location/method/zone, weekdays, timezone, cutoff, hours, lead time, date-specific overrides |
| SlotCapacity / CapacityHold | date/method/location/slot, max/committed, cart/attempt link, expires_at, state; unique booking/attempt constraints |
| FloristCartDetails | cart link, method, selected date/location/zone, quote version, recipient, instructions, per-item personalization |
| FloristOrderDetails | unique order link, immutable confirmed quote/recipient/gift snapshot, operational status, booking reference |
| OperationalEvent / Reconciliation | actor, event type, previous/new state, external event ID, retries, error category, timestamps; unique dedupe keys |
| SiteSettings / Navigation | validated settings, menu items, ordering, draft/publication revision |
| ContentPage / ContentRevision | handle, type, typed blocks, SEO, draft/published revision, publish dates, author |
| MediaAsset / Redirect | media references, alt/focal point, visibility; unique source path and safe target |
| Review | product/order association, rating 1–5, body, verification, moderation, timestamps |
| Enquiry / NewsletterConsent | type, contact, consent/time, status/assignment; minimal data retention |

Define migration/index/foreign link strategy in technical design, including unique keys, lifecycle and retention. Keep IDs opaque. Protect PII and preserve order financial history. Store versioned policies/quotes at order confirmation; avoid exposing purchaser contact on recipient-facing views. Use native APIs for standard commerce operations.

Proposed custom API contracts (confirm exact conventions and auth with baseline):

| API area | Purpose |
|---|---|
| `POST /store/florist/availability` | Validated cart/variant, postcode/suburb or pickup location, requested date range; returns server eligibility/fees/slots/reasons |
| `POST /store/florist/carts/:id/details` | Authorize cart session, validate and persist recipient, items, gift details and fulfillment selection |
| `POST /store/florist/carts/:id/prepare` | Server quote revalidation and idempotent capacity hold integrated into supported checkout workflow |
| `GET /store/content/:handle` | Published revision only; never draft or private fields |
| `GET /store/florist/search` | Paginated indexed results, allowed filters/sort |
| `POST /store/enquiries`, `POST /store/newsletter` | Validated input, consent, spam/rate protection |
| `POST /store/reviews` | Verified order/customer ownership or secure review token |
| `/admin/florist/*`, `/admin/content/*` | Authenticated/authorized CRUD, preview, publish, delivery calendar, order operations and reports |

No direct client DB access. Store routes use Medusa publishable key/sales channel as applicable plus real session/ownership checks for private operations (publishable key alone is not authentication). Admin requests enforce staff privileges. Validate payload schemas, limit pagination/body size, sanitize output, consistent error codes (`ZONE_UNSUPPORTED`, `DATE_UNAVAILABLE`, `CUTOFF_PASSED`, `CAPACITY_FULL`, `QUOTE_CHANGED`, `STOCK_UNAVAILABLE`, etc.). Never trust client totals or client-provided status. Document OpenAPI or equivalent request/response examples, authorization and idempotency behavior.

## 14. Notifications and operational jobs

- Transactional email: order confirmed, payment issue where appropriate, ready for pickup, out for delivery, delivered/collected, rescheduled, cancelled/refunded, review invitation (subject to consent/legal basis), password reset and enquiry acknowledgment. Separate merchant new order/exception alerts. Templates use original branding, accessible text, correct Melbourne date/time and AUD; admin-editable safe copy with validated variables and preview/test send.
- Queue email via supported subscribers/jobs; unique notification key per order/event/template prevents duplicates. Retry temporary failures with backoff, record permanent failure and allow authorized resend. Payment/order success must not depend on email availability. Configure SPF, DKIM and DMARC with verified sending domain; minimize PII in provider logs.
- Scheduled tasks: capacity hold expiry, payment reconciliation, scheduled publication, reminder/report if approved, cleanup under retention policy and backup health monitoring. Job failures visible in logs/alerts. Worker restart safe and idempotent.

## 15. Security, privacy and quality requirements

- HTTPS everywhere; secure cookies, appropriate SameSite/CSRF defenses for cookie-authenticated mutations, exact CORS, CSP compatible with Stripe and image providers, HSTS after TLS verified, security headers and input validation. Rate limit authentication, checkout, public forms, search and sensitive endpoints; do not block legitimate Stripe retries. Use least privilege DB/storage credentials, SSH keys, firewall, non-root containers where practical, patched base images and secrets outside Git.
- Validate uploads by actual content/type/size, random keys, authorized upload, reject executable/SVG unless safely sanitized, private documents in private storage with signed access, public product imagery separate. Sanitize rich text against XSS; validate links against unsafe schemes and open redirects. No competitor scraping or private data in seed fixtures.
- Protect customer and recipient PII; log identifiers rather than raw addresses/messages, redact tokens/secrets, restricted exports and audited access. Retention/deletion policy balancing legal records and privacy; customer data requests handled by owner. Never include PII in analytics, cache keys exposed to client, public sitemap or error traces. Do not expose production admin credentials to Codex.
- Automated lint, types, builds, unit/integration/E2E tests, dependency and secret scanning. Review high-impact vulnerabilities before release. Accessibility audits and manual keyboard checkout test. Error monitoring, structured logs, correlation IDs, uptime/health checks, disk/DB/Redis/worker alerts and Stripe reconciliation alerts. Admin and checkout no-store where appropriate.
- Initial load target: agreed low-volume florist workload; staging test at 25 concurrent browsing users plus 5 concurrent checkout attempts, record p95 API response times (target < 750 ms for ordinary reads excluding third-party latency) and failure rate (<1% unexpected errors under test). Capacity race tests separately. Adjust after baseline measurement; no production capacity guarantee from VPS specs alone.

## 16. Hostinger deployment and recovery

Hostinger VPS is chosen over regular Web/Cloud hosting because the application needs PostgreSQL, Redis, separate persistent worker and custom runtime. Hostinger documents VPS Docker support and lists PostgreSQL/Redis under VPS support. Do not assume an Australian VPS region is available just because an Australian CDN edge is advertised. Choose the lowest-latency available Asia-Pacific region after measuring Melbourne latency and reviewing data residency requirements. Merchant approves plan and region.

Proposed starting sizing (estimate, not plan guarantee): 4 vCPU, 8 GB RAM and adequate SSD/NVMe storage for images excluded from VPS, logs, DB and backup staging. If budget demands smaller VPS, benchmark first and build container images in CI rather than on VPS; upgrade if memory/CPU/disk limits fail tests. Single VPS is a single point of failure; do not promise high availability. External object storage, email and offsite backups are separately approved costs.

Compose services: reverse proxy, `storefront`, `medusa-server`, `medusa-worker`, `postgres`, `redis`; one-shot migration job and backup/monitoring scripts. Build immutable images via CI, pin release tags/digests, use private registry as needed, health checks, restart policies, persistent volumes, internal network and resource limits. Server/worker share compatible code/config and DB/Redis, use documented worker modes and production providers. Run migrations once per release, not on both startup paths. Only proxy ports public (SSH restricted); worker/DB/Redis internal. Admin behind auth; consider MFA/access gateway without blocking public API/webhook routes.

Environment inventory (names illustrative except where verified; map to pinned `.env.template` and config): `DATABASE_URL`, `REDIS_URL`, `MEDUSA_WORKER_MODE`, `PORT`, `JWT_SECRET`, `COOKIE_SECRET`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_STRIPE_KEY`, backend URL, public storefront URL, Stripe secret/webhook secret, S3 endpoint/bucket/region/credentials, email API key/from, revalidation secret and optional monitoring/analytics IDs. Provide `.env.example` with placeholders only. Never prefix a secret with `NEXT_PUBLIC_`. Validate required config at startup, separate test/staging/live credentials, use protected secrets and restrictive file permissions.

Deployment steps:

1. Merchant-owned VPS/domain/DNS and third-party accounts; SSH hardening, firewall, OS patches, Docker, monitoring and backup target. Prepare separate staging environment/data and Stripe test account configuration; avoid exposing staging to indexing or real customers.
2. Build CI checks and image release, test database restore and migration in staging. Deploy Compose and configure TLS, DNS, reverse proxy, CORS, asset URLs and email sender. Smoke test API/admin/storefront and webhook endpoint. Create first owner securely; never use demo password.
3. Before production, export verified backup, run approved migrations, deploy new images, run smoke tests, check worker/queue and payment reconciliation. Approve live keys and real merchant data only at launch gate. Roll back to known image only if schema compatible; otherwise use documented forward fix or reviewed DB restore with order/payment reconciliation. Never casually restore over newer paid orders.
4. Daily encrypted PostgreSQL backups to independent storage plus media/versioning strategy and configuration recovery documentation. Initial RPO target <=24h and RTO <=4h, subject to tested restore and merchant approval; more frequent backups/WAL strategy if required. Retain daily backups 14 days and weekly 8 weeks as provisional policy; test restore before launch and periodically. VPS snapshots alone are not sufficient. Backup/restore also accounts for Redis durable state as needed and Stripe reconciliation.
5. Deliver `deploy/compose.yml`, Dockerfiles, proxy config, environment template, CI workflow, backup/restore scripts, `docs/DEPLOYMENT.md`, `docs/RUNBOOK.md` and cost/ownership inventory. Document incident response, certificate renewal, updates, domain transfer, rotation and offboarding. No production deployment without client approval.

## 17. Acceptance criteria and test matrix

| ID | Scenario | Expected outcome |
|---|---|---|
| T01 | Guest selects variant, add-on, recipient/date, valid zone and test card | One paid order, correct amount, one committed booking, one confirmation |
| T02 | Merchant changes variant price, adds category, reorders hero and publishes | Correct public updates without deployment; draft not publicly visible |
| T03 | Unsupported postcode or ambiguous suburb | Checkout cannot proceed; clear alternatives/pickup if eligible |
| T04 | Before, at and after cutoff; Melbourne DST/midnight | Correct date eligibility; no server timezone dependence |
| T05 | Holiday closure, seasonal override, product lead time | Calendar excludes invalid dates; API enforces same rules |
| T06 | Two carts compete for last slot or last tracked item | At most allowed capacity/stock committed; loser recovers safely |
| T07 | Price, fee, stock or rule changes while cart open | Requote with explicit customer acceptance; no undercharge |
| T08 | Pickup location/slot selected, no delivery address | Valid pickup order with correct fee and collection details |
| T09 | Stripe decline, 3DS, retry, duplicate submit/webhook, event order reversal | Correct backend state, no duplicate charge/order/reservation |
| T10 | Payment succeeds but order finalization fails | Durable exception, safe retry/void/refund and staff alert; no false success |
| T11 | Abandoned checkout hold expiry and late payment | Safe release/reconciliation; no lost payment or overbooking |
| T12 | Authorized partial/full refund and cancellation | Correct native/provider records, audit, notices and capacity policy |
| T13 | Staff role attempts unauthorized native/custom route or another customer's order | 401/403/404 as appropriate; no data leakage or mutation |
| T14 | CMS preview, draft, publish, rollback, slug change | Preview authorized, correct public revision, safe redirect and cache invalidation |
| T15 | Unsafe rich text/upload, form spam, export formula input | Rejected/sanitized/rate-limited safely |
| T16 | Search/filter/sort, sold-out item, mobile quick view | Correct results and accessible navigation; cannot bypass required options |
| T17 | Gift anonymity, card length, hospital/unit details, add-on removal | Accurate fulfillment snapshot; no private sender leak or orphan item |
| T18 | Email provider unavailable; worker retries/restarts | Order remains valid, deduped retry and visible exception |
| T19 | Review moderation and verified purchase | Only approved genuine reviews visible; rating counts accurate |
| T20 | Enquiry/newsletter consent and unsubscribe | Valid submission, notification, correct privacy and suppression behavior |
| T21 | Mobile/desktop, keyboard/screen reader, performance and SEO | Meets agreed targets or documented approved remediation |
| T22 | Clean staging deploy, backup restore, rollback rehearsal | Working app, preserved data, tested recovery and documented runbook |
| T23 | Conditional recurring/paid workshop/alcohol capability disabled | No purchasable or misleading public flow until approved and independently tested |

Use unit tests for zone/date/price calculations and state transitions; integration tests with real test PostgreSQL/Redis and Medusa workflows; E2E with Playwright or compatible baseline tooling and Stripe test mode. Include negative security tests. CI must run deterministic checks without live credentials. Manual merchant UAT includes mobile purchase, catalogue edit, homepage edit, closure creation, print card, fulfillment and refund; record sign-off with evidence.

## 18. Development roadmap and deliverables

All phases are required for core launch; phase order may change based on dependency analysis. Do not use time estimates as commitments. Reference parity is tracked in feature matrix; conditional capabilities require written decisions before launch.

| Phase | Deliverables | Exit gate |
|---|---|---|
| P0 — Baseline | Clone/pin starter, local DB, demo checkout, repo audit, feature matrix, decisions, design direction | Native baseline builds and runs; dependencies and scope reviewed |
| P1 — Commerce foundation | AU region, catalogue attributes/variants, native inventory/cart/order/account, original seed, Stripe test proof of concept | Basic test purchase and admin product edits pass |
| P2 — Premium storefront | Responsive design system, navigation, home, catalogue, filters/search, PDP, cart/account | Merchant approves original visual direction and responsive navigation |
| P3 — Florist engine | Zone rules, calendar, reservation workflow, gifts/recipient, fulfillment board and admin controls | Cutoff, DST, concurrency, pickup and quote tests pass |
| P4 — Checkout and payments | Full checkout integration, webhook/reconciliation, email, refund, exception handling | T01–T13 and T17–T18 pass; no live charges |
| P5 — Merchant CMS and services | CMS, media, menus, pages, blogs, reviews, enquiry, newsletter, SEO, reports, role enforcement | Merchant edits content/catalogue/rules without code; security tests pass |
| P6 — Conditional scope | Record business decisions; implement approved recurring billing/ticketing/restricted products separately with tests, otherwise hide | No unresolved feature falsely presented as available |
| P7 — Production hardening | Compose, CI, staging, monitoring, backups, load/accessibility/security, merchant UAT | Tested restore, launch checklist and merchant sign-off |
| P8 — Launch/handover | Approved live keys/data, DNS/TLS, production smoke/reconciliation, training and documentation | Merchant owns access and accepts release |

Required repository deliverables: application source with migrations, `PRD.MD`, updated README, `.env.example`, `docs/BASELINE.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/FEATURE_MATRIX.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/ADMIN_GUIDE.md`, `docs/DEPLOYMENT.md`, `docs/RUNBOOK.md`, `docs/TEST_REPORT.md`, deployment/CI files, test fixtures, automated tests and client handover checklist. Follow actual repository conventions rather than forcing these conceptual paths on upstream code.

Definition of done for each requirement: real implementation, native module compatibility, migration and validation, permission checks, merchant UI where applicable, accessible storefront behavior, tests run with results recorded, docs updated, code reviewed and no unresolved critical defects. Launch requires merchant-approved content, business rules, legal policies, live Stripe verification, domain/TLS, restored backup test and production authorization. Mark unimplemented or blocked items explicitly.

## 19. Merchant decisions and launch inputs

These questions are not blockers to generating the PRD or building synthetic staging data. Ask the merchant one at a time when needed, prioritize commercial and launch risks, record approved values in `docs/DECISIONS.md` and avoid publishing placeholders.

| Priority | Input / decision | Provisional approach |
|---|---|---|
| 1 | Confirm legal/trading name, ABN, address, store(s), domain, owner, contact | Working name Flowers Center Toorak; one location initially, expandable; no competitor address |
| 2 | Actual catalogue CSV, images/rights, sizes, prices, stock and categories | Synthetic floral products in development only |
| 3 | Exact postcodes/suburbs, fees, thresholds, delivery hours, cutoff, lead times, pickup slots, blackout dates, capacity | Configurable rules; sample 4 pm cutoff is not live policy |
| 4 | Merchant's Stripe Australia account, supported methods, refund and capture workflow | Test cards first, live switch only on approval |
| 5 | GST registration, tax invoices, privacy/terms/refund/substitution policies, marketing consent | No unapproved legal/policy copy published |
| 6 | Logo, colors/fonts, approved photos, page copy, service list, branding direction | Proposed original premium palette; client approves design |
| 7 | Gift add-ons, workshop paid booking, recurring billing, alcohol sales/licensing | Generic gifts/enquiries active after approval; restricted/recurring/ticketing conditional |
| 8 | Hostinger VPS budget/region, domain DNS, object storage/email provider budget, data residency | Proposed VPS 4 vCPU / 8 GB, exact plan unconfirmed |
| 9 | Staff roles, permissions, operational workflow, reports and training | Owner first, restricted roles only after access-control tests |
| 10 | Support/maintenance arrangement, backup retention, expected load, launch scope | Proposed targets above, agree before production |

## 20. Research and official implementation references

Reviewed public sources on 2026-12-01. Use current version-matched documentation when implementing; URLs may evolve. The reference was inspected through public pages, not private admin or live checkout. No repository clone, load test, deployment or payment was executed during PRD research.

- Reference collection: https://www.victoriawhitelaw.com.au/collections/flower-delivery-south-yarra
- Reference home: https://www.victoriawhitelaw.com.au/
- Example product: https://www.victoriawhitelaw.com.au/products/danillo-bouquet-roses
- Reference FAQs: https://www.victoriawhitelaw.com.au/pages/faqs
- Reference delivery policy: https://www.victoriawhitelaw.com.au/policies/shipping-policy
- Official Medusa starter: https://github.com/medusajs/dtc-starter
- Starter agent guide: https://github.com/medusajs/dtc-starter/blob/main/AGENTS.md
- Medusa architecture/deployment: https://docs.medusajs.com/learn/deployment/general
- Admin customization: https://docs.medusajs.com/learn/customization/customize-admin
- Admin fundamentals: https://docs.medusajs.com/learn/fundamentals/admin
- Native Stripe provider: https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe
- Payment webhooks: https://docs.medusajs.com/resources/commerce-modules/payment/webhook-events
- S3 file provider: https://docs.medusajs.com/resources/infrastructure-modules/file/s3
- Subscription recipe: https://docs.medusajs.com/resources/recipes/subscriptions
- Stripe webhook guide (implementation reference): https://docs.stripe.com/webhooks
- Hostinger supported databases: https://www.hostinger.com/support/which-databases-and-data-tools-are-supported-at-hostinger/
- Hostinger VPS: https://www.hostinger.com/au/vps-hosting
- Hostinger server location information: https://www.hostinger.com/support/1583267-where-are-hostinger-servers-located/
- ACCC price displays: https://www.accc.gov.au/consumers/pricing/price-displays
- ACCC consumer guarantees: https://www.accc.gov.au/business/selling-products-and-services/consumer-rights-and-guarantees

## 21. First Codex instruction (copy into your coding session)

> Read PRD.MD and the existing repository AGENTS.md and README. Treat the PRD as the business specification. Inspect the pinned official Medusa DTC Starter, all relevant package versions and existing commerce, Stripe, admin and storefront functionality. Produce docs/BASELINE.md, docs/FEATURE_MATRIX.md, docs/IMPLEMENTATION_PLAN.md and docs/DECISIONS.md, mapping every requirement to native functionality or a specific extension, with affected files, migrations, permissions and tests. Identify any version or architectural conflicts. Do not rewrite the project, implement all phases at once, deploy, use live Stripe credentials or invent merchant business rules. Start with Phase P0 only: validate local setup and document baseline results. Present the plan and request review before proceeding to P1. For unresolved blocking business decisions ask one question at a time; use clearly labeled synthetic data for nonblocking development. Prioritize a flexible merchant Admin, secure payment/order integrity and the florist delivery engine over decorative features. Keep docs/PROGRESS.md current.

---
End of PRD.
