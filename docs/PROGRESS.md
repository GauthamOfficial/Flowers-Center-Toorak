# Progress

## Media, site settings and homepage blocks — 4 December 2026

- **WebP image pipeline.** Every Medusa upload, including native product photos, goes through the new `florist-image` file provider. It checks the real file format (JPEG, PNG, WebP, AVIF, HEIC, TIFF and GIF; SVG and other files are refused), applies camera rotation, removes metadata such as GPS location, fits images within 2560 px and stores them as WebP. Animated GIF and WebP stay animated. CSV files for product import and export pass through unchanged. Presigned and streamed uploads are limited to CSV so they cannot skip conversion. Storage uses the official S3 provider when `FLORIST_MEDIA_HOST` is set and the backend `static` folder otherwise (development only). Production requires S3.
- **CT-01 and AD-03 media library.** Owner-only **Media library** page and `/admin/florist/media` routes: upload several images with a description, search, edit descriptions, copy links and delete. Deletion is refused while a current draft, published page or site setting still uses the image. Content editors choose images from the library instead of typing URLs. Uploads, description changes and deletions are audited.
- **AD-03 site settings.** Owner-only **Site settings** page and `/admin/florist/settings`: announcement bar, contact details, opening hours, social links, header menu links, footer columns and a footer note, with conflict detection between tabs. The storefront header, mobile menu, footer and contact page read the published settings through `/store/florist/settings` (cached for 60 seconds).
- **SF-01 homepage blocks.** New CMS blocks: featured products (a collection, or hand-picked products in order), image tiles and service cards, alongside hero, text, links and announcement.
- **Deployment.** Caddy accepts up to 16 MB on `/admin/uploads` only; Admin sends one image per request. New optional variables `FLORIST_IMAGE_MAX_DIMENSION`, `FLORIST_IMAGE_QUALITY` and `FLORIST_IMAGE_MAX_MB`. `sharp` 0.35.5 added to the backend through pnpm.
- **Verification.** 58 unit tests and 12 HTTP tests passed. Backend lint, backend and storefront type checks and `medusa build` passed. A running storefront rendered the new blocks, settings and contact page and served uploaded images as optimised WebP. See [Test report](TEST_REPORT.md).
- **Admin password reset.** "Forgot password" on the Admin login now emails a reset link through Resend straight away (the token lasts 15 minutes and is never stored or logged). Order notices and the reset email share one Resend sender. New `FLORIST_ADMIN_URL`, required in production when email is enabled.
- **Customer password reset.** "Forgot your password?" on the storefront sign-in emails a link to a new reset page. The token is kept out of server logs, the reply never reveals whether an account exists, new passwords need 8 or more characters, and a link works once within 15 minutes. New `FLORIST_STOREFRONT_URL`.
- **SF-02 in-stock filter.** The product index has an `in_stock` field: true when any variant can be bought (stock not tracked, backorders allowed, or stock available in the product's sales-channel locations, using Medusa's availability rules). Stock level and reservation events re-index the affected products. The shop, category and collection pages have an **In stock only** toggle.
- **SF-03 quick view.** A **Quick view** button on the shop grid opens the product in a dialog with photo, description, options, gift add-ons and add-to-cart, loaded the same way as the product page. The dialog leaves the page address unchanged.
- **FL-04 courier handoff.** From the calendar, staff record which courier or driver took a ready delivery (reference and HTTPS tracking link optional), then record delivery or collection: who received it or where it was left, an optional WebP photo and notes. Recording delivery marks the booking fulfilled. Both steps are audited.
- **Still open.** Delegated staff roles, automated payment compensation (needs Stripe test keys), a Content Security Policy once Stripe is configured, and the merchant-dependent gates below.

## Operations, reporting and discovery — 4 December 2026

Engineering work that needs no merchant input, continued from the local Phase 07 state.

- **AD-04 and FL-04 audit.** New `florist-audit` module records actor, action, reason and changed fields for service rules, date overrides, booking status, reschedules, capacity releases, content publishing, redirects, review moderation, enquiry triage and product profiles. Owner-only Admin page **Florist audit log**.
- **FL-04 rescheduling.** Owners can move a paid booking that is not yet ready or fulfilled to another date and time on the same rule, with recorded customer agreement. Availability uses checkout rules under the same capacity lock. The paid fee is kept; history is stored on the reservation and a `booking_rescheduled` notice is queued.
- **AD-04 reports.** `/admin/florist/reports` and **Florist reports** show AUD sales by Melbourne order date (merchandise, discounts, delivery, tax, captured, refunded, net captured, average paid order), product and variant sales, promotion usage and capacity utilisation, with CSV exports that omit contact details and neutralise spreadsheet formulas.
- **CT-02 and AD-02 redirects.** Owner-managed redirects, automatic redirects when a product or collection handle changes, single-hop chain collapsing, and a 308 from storefront product, collection, category and page routes when the requested record is missing. A migration script records existing handles.
- **SF-02 best selling.** Hourly job ranks products by units on paid, non-cancelled orders over 90 days; the search index has a sortable `units_sold` field and the storefront has a **Best selling** sort.
- **Fixed during this work.** A second read-only product link into the catalogue module made `florist_product_profile` resolve to the wrong table; the search index now reads the ranking directly instead.
- **Verification.** 45 unit tests and 9 PostgreSQL-backed HTTP tests passed (6 existing, 3 new). Backend lint, backend and storefront type checks, and `medusa build` with the Admin bundle passed. A running storefront returned 308 for a redirected product, 404 for an unknown product and 200 for a live one. See [Test report](TEST_REPORT.md).
- **Still open.** Stock-availability filter, quick view, managed navigation and site settings, media library, courier handoff details, delegated staff roles, automated payment compensation, and all merchant-dependent gates below.

## Local development through Phase 07 — 2 December 2026

| Phase | Implemented locally | Review and remaining work |
|---|---|---|
| 02 | Editorial home, original preview asset, navigation, taxonomy facets, SKU search, florist product details and moderated reviews on product pages. Product price and stock retrieval avoids the Next data cache. | Mobile, keyboard and accessibility audit, best-selling and availability discovery, full product and homepage personalization. |
| 03 | Melbourne date and cutoff rules, capacity holds, calculated shipping, draft quote previews and pickup with separate billing and collector. Native gift lines have distinct group identities and current prices. Checkout reviews the recipient and delivery details. Owners can preview preparation sheets and delivery labels and export product quantities. | Multiple locations per channel, courier handoff, rescheduling and full preparation acceptance. |
| 04 | Stripe test provider and signed webhook configuration, payment and completion guards, native-order replay, confirmation based on capture and booking, reconciliation job and notification outbox. Owners can release future capacity after native cancellation and settled refunds, with an audit reason. | Merchant Stripe test credentials and 3DS, decline, replay, refund, expiry and compensation proof. Automated void and refund recovery remains open. |
| 05 | Typed CMS drafts and publication, revision rollback, articles and service pages, SEO basics, enquiry inbox, verified reviews and an operations summary. Separate newsletter opt-in, confirmation and unsubscribe keep consent history. | Managed navigation, advanced media and redirects, detailed financial reports and audited staff access. Approved sender and provider access are required for email delivery evidence. |
| 06 | Service enquiry pages support enquiries only. Paid workshop, recurring purchase and restricted-goods routes remain absent. | Merchant decision and acceptance of conditional scope. |
| 07 | Hostinger-oriented Compose, release Dockerfile, Caddy, CI, backup and restore scripts, API and Admin guides, deployment runbook and client checklist. | Registry release, staged restore and rollback, external security and load checks, merchant UAT. |
| 08 | Handover checklist drafted. | Merchant-approved content, legal terms, service rules, launch access and release sign-off. |

[Test report](TEST_REPORT.md) records the local evidence and what remains unverified. Development changes are in the local workspace. The initial Phase 00 commit remains the only published revision.

The calculated-delivery and pickup checks used the native demo payment provider in an isolated PostgreSQL database. The quote tests cover base-fee waivers, date surcharges, stale basket or rule revisions and unsigned rates. Pickup tests cover separate purchaser and collector details and a fresh quote after a collector change.

## Phase 01 — 1 December 2026

The Australian commerce foundation is implemented locally. The Stripe purchase portion of the review gate is pending merchant test credentials.

- **SF-02, SF-03 and AD-02 foundation.** Added a linked florist profile with typed flower, occasion, colour and merchandising fields. The owner-only Admin editor looks up native gift variants by SKU. The native Store Products route exposes the approved subset to the PDP. Prices, sizes and stock belong to native Medusa records.
- **SF-04 and PAY-01 foundation.** Added an opt-in AU/AUD seed, AU storefront defaults, priced search fields and the official Stripe test provider configuration. The local AU demo uses native fulfillment, stock and checkout. Stripe test secrets remain pending the merchant discussion and a Stripe purchase, 3DS or capture has no recorded test result.
- **PAY-02 foundation.** The demo uses a native Australian tax region and synthetic tax settings. Real fees, GST and policies require merchant approval.
- **Platform.** Added the profile migration and fresh/upgrade verification. The Phase 00 database retained its European region and order. The fresh database contained one AU region and one AU demo key after replaying the seed. Removed the inherited lint errors and added Windows-compatible Jest scripts and strict build-time storefront type checking.
- **Verification.** Eight unit tests and three PostgreSQL-backed HTTP tests passed. The HTTP tests covered public field filtering, native SKU lookup, owner-only writes, invalid gift references, stock rejection, an AUD 77.50 native guest order and same-order completion replay. The built storefront rendered the saved profile and the Admin shell responded.
- **Remaining review work.** Original React hooks warnings remain in the storefront. Full browser Stripe and webhook testing, paid checkout reconciliation, florist pickup and delegated staff testing remain open. See [Commerce boundaries](COMMERCE_BOUNDARIES.md) for the endpoint inventory and local verification.

## Phase 00 — 1 December 2026

- Read the PRD, upstream instructions and starter README. Audited the pinned monorepo and recorded native behavior, version constraints, extension seams and inherited defects.
- Produced baseline, feature matrix, decisions, implementation plan, system architecture, database architecture and review-gated roadmap.
- Rebranded the workspace packages, README and storefront labels. Removed starter promotion and automatic upstream update integration while preserving licence/provenance.
- Ran frozen dependency installation, database migration, backend and storefront builds, storefront type check, lint, test discovery and a native demo checkout. [Baseline](BASELINE.md) records results and limitations.
- Git publication uses the standalone destination and a regular branch push. The merchant authorized public visibility for this initial push. Local configuration and credentials stay outside Git. [Decisions](DECISIONS.md)

The Phase 00 review gate covered the baseline and provisional design choices. The native smoke established the starter's behavior. See the latest [test report](TEST_REPORT.md) for product acceptance evidence.
