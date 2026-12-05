# Test report

Local verification uses Node.js 22.23.4, pnpm 10.11.1, Medusa 2.23.1, Next.js 16.3.8 and an isolated synthetic AU database on PostgreSQL 17.9. The native system provider is used for local commerce checks. Stripe payment acceptance remains pending merchant test credentials.

## Recorded checks

### 5 December 2026 — password reset

| Check | Result |
|---|---|
| Unit suites | 70 passed, including Admin and customer link building, HTTPS enforcement in production, the token kept out of logs and idempotency keys, customer links with the token after `#`, retries on server errors only, and the five-per-hour limit. |
| Live reset against Medusa | A synthetic customer requested a reset (201; the subscriber ran and reported email disabled). With a real token from Medusa's reset workflow, a fake token was refused (401), the new password was set (200), the new password signed in and the old one did not, and reusing the token was refused (401). An Admin reset request and an unknown address both returned 201. |
| Storefront | `/au/reset-password` rendered with noindex and no-referrer; the sign-in form shows "Forgot your password?". Type checks and lint clean (28 existing storefront warnings, none new). |

### 5 December 2026 — stock filter, quick view, courier handoff

| Check | Result |
|---|---|
| Unit suites | 76 passed. New: stock channel choice, untracked and backorder variants, tracked stock, variants without inventory items, and handoff and delivery validation (courier required, HTTPS tracking only, recipient or safe-drop location required, approved photo URLs only). |
| Search index | Migration rebuilt the product index as version 3 with `in_stock` true for both demo products. Setting the vase's available stock to 0 through the Admin API set it to false within seconds; restoring stock set it back to true. |
| `florist-operations` HTTP suite | Extended: on a paid, ready delivery booking, handoff rejected an empty courier, an http tracking link, a booking not yet ready and an unauthenticated request, then saved; delivery rejected a missing recipient and a foreign photo URL, then saved and moved the booking to fulfilled; a later handoff was refused; audit recorded both steps. All 12 florist HTTP tests passed. |
| Build and static checks | Backend lint, backend and storefront type checks clean; `medusa build` built the server and Admin bundle; storefront lint unchanged at 28 existing warnings. |
| Quick view | Type checked and linted; it reuses the product page's data loading and add-to-cart. Not yet exercised in a browser (no browser automation installed). |

### 4 December 2026 — media, settings and blocks

Run on Node.js 26.13.0 against the isolated PostgreSQL 17.9 database with the synthetic AU demo.

| Check | Result |
|---|---|
| Unit suites | 58 passed. New: upload classification (SVG refused even when renamed), safe WebP names, base64 and binary content decoding, conversion that shrinks a 3000 px JPEG to 1200 px WebP and removes EXIF, no enlargement, rejection of disguised, oversized and truncated files, provider pass-through of CSV and refusal of presigned image uploads, approved media URL rules, the new block schemas and site settings validation. |
| `florist-media` HTTP suite | 3 passed. A 3200×2000 JPEG with EXIF uploaded through `/admin/uploads` was stored as 2560×1600 WebP without EXIF; SVG, PDF and a disguised JPEG returned 400; a presigned image upload was refused. Media registration rejected a foreign URL and unauthenticated access, search and description edits worked, deletion was refused while a page draft used the image and succeeded after, and the file then returned 404. Audit recorded upload, update and delete. Settings rejected protocol-relative and `javascript:` links, saved, returned 409 for a stale save and were served to the Store API. |
| Existing florist HTTP suites | `florist-scoped` 6 and `florist-operations` 3 passed after restocking the synthetic demo inventory that earlier runs had reserved. |
| Build and static checks | Backend lint clean; backend, Admin and storefront type checks clean; `medusa build` built the server and Admin bundle. Storefront lint reports 28 existing warnings, none in changed files. |
| Storefront | Next.js dev server rendered image tiles, service cards and hand-picked products in order, the settings announcement and header link, footer contact, hours, social link, column and note, and the contact page. `/_next/image` served the uploaded image as WebP and returned 400 for a localhost path outside `/static`. |

| Check | Result |
|---|---|
| Unit suites | 13 passed across Stripe key configuration, product profile schemas, CMS validation and florist calendars. |
| Phase 01 PostgreSQL HTTP suite | Three earlier integration checks passed for native profile, inventory and checkout. The seeded native guest order was AUD 77.50 and replays returned one order. |
| Scoped florist PostgreSQL HTTP suite | Four checks passed. Calculated delivery charged AUD 4.50 on a two-item basket after the base-fee waiver, for an AUD 134.50 native order. The suite also covered forged rates, stale quotes, unpublished rule previews, billing-only pickup and collector changes, slot concurrency, order replay, customer ownership, reviews, CMS visibility and enquiries. |
| Migrations | Florist fulfillment, CMS and review/outbox migrations applied to the isolated AU database. A repeat migration reported the database up to date. |
| Compile and lint | Medusa backend and Admin and Next.js builds completed. Lint had zero errors and 28 inherited storefront warnings. The storefront uses the Next.js Proxy file convention. |
| Deployment configuration | Validated Compose and Caddy with the official CLIs without starting containers. Both shell scripts passed `bash -n`. |
| Browser smoke | Chrome rendered home at 320, 375 and 1440 pixels and catalogue, product and journal at 375 pixels. The tested pages showed no horizontal overflow. The hero loaded, the first Tab reached the skip link, and robots, sitemap and the Admin shell responded. |
| Browser guest checkout | Completed a synthetic AU guest order with a gift note, reserved delivery and native demo payment. The confirmed shopper saw the booked date. An anonymous request received no confirmation details. UCP, direct-buy and cart-resume paths returned 404 in the florist scope. |
| Browser calculated shipping | Chrome showed AUD 18.25 before the shopper continued to payment and carried the same shipping fee through to the confirmed native order. |
| Browser pickup | Chrome completed free pickup with a separate collector and purchaser billing address. The address step showed no delivery-address fields. Confirmation showed the pickup date, time and collection instructions. |
| Store search | The native index matched a synthetic SKU to its product and returned the populated occasion facet. |
| Dependency and credential checks | An unignored-source scan found no matches for common private key, Stripe and GitHub token patterns. The local dependency advisory request failed npm registry TLS certificate validation. A dedicated CI job runs the production advisory audit. |

### 4 December 2026 additions

Run on Node.js 26.13.0 against an isolated PostgreSQL 17.9 database seeded with the synthetic AU demo.

| Check | Result |
|---|---|
| Unit suites | 45 passed, including audit change detection, report CSV escaping and formula neutralisation, Melbourne date bounds across the April DST change, sales and capacity aggregation, redirect path validation and chain planning, and best-seller counting. |
| `florist-operations` HTTP suite | 3 passed. Rescheduling rejected missing agreement, an unauthenticated owner, a full date and a date beyond the horizon, then moved a paid booking, freed the original date, recorded history and audit, and refused a ready booking. Reports rejected bad ranges and exported CSV with no contact details. Redirects rejected external and identical paths, served and disabled a manual redirect, and followed three product renames without chains. |
| `florist-scoped` HTTP suite | 6 passed after the changes. |
| Build and static checks | Backend lint clean; backend and storefront type checks clean; `medusa build` built the server and Admin bundle. |
| Storefront redirect | Next.js dev server returned 308 to the current product for a redirected path, 404 for an unknown product and 200 for a live product. |
| Best-selling sort | The product index stored units 3 and 2 for the demo products and the store search returned them in opposite orders for descending and ascending sorts. |

## PRD acceptance

| ID | Local evidence and outstanding acceptance |
|---|---|
| T01 | Partial. A browser guest order, delivery booking and protected confirmation passed with the native demo provider. Linked gift selection and a merchant Stripe test card are pending. |
| T02 | Partial. Draft and public revision are distinct. Native price/category changes and editorial updates need the combined merchant UAT. |
| T03 | Partial. Rules reject unsupported zones and ambiguous matches. Complete recovery UX and pickup alternatives still need proof. |
| T04 | Unit tests cover strict cutoff and Melbourne date behaviour, including DST. Review the deployed configuration in staging. |
| T05 | Unit coverage exercises overrides and lead time. Merchant holidays, exceptions and mixed carts require staging proof. |
| T06 | Two carts raced for a single slot and one held it. Parallel purchase of the final inventory item still needs proof. |
| T07 | Calculated pricing rejected quotes after a surcharge or basket change and required a fresh review. The native order used the resulting shipping fee. Stripe verification and combined production repricing acceptance remain open. |
| T08 | Browser and HTTP checks passed for free pickup with purchaser billing and separate collector details. The native order used the verified shop address, stored the selected slot and showed collection instructions. |
| T09 | Local completion replay passed. Test Stripe declines, 3DS, retries, timeout and webhook ordering with merchant test credentials. |
| T10 | Durable booking exception and pending confirmation are implemented. Verify recovery and implement or approve audited compensation. |
| T11 | Hold expiry and payment exception jobs are implemented. Late provider success requires staging proof. |
| T12 | Native refund and cancellation capabilities are available. Integration, notices and capacity disposition remain open. |
| T13 | Owner-only writes, guest grant and cross-customer denial are covered by local integration. Delegated staff, native route coverage and privacy audit remain open. |
| T14 | Draft isolation, publication, previous-revision rollback and unpublishing passed at the API. Protected external preview links, combined browser UX and redirects remain open. |
| T15 | CMS input validation, media host restrictions and enquiry honeypot and limit are implemented. Upload, abuse and export proof remain open. |
| T16 | Native discovery and taxonomy facets are implemented. Best-selling and stock facets, quick view and complete mobile acceptance remain open. |
| T17 | Booking accepts an anonymous gift message. Hospital details, add-on pairing/removal, labels and privacy acceptance remain open. |
| T18 | Durable Resend queue and retry code are implemented. Restart, provider failure and deduplication on the staged release remain open. |
| T19 | Local captured purchase, non-owner rejection, duplicate rejection, moderation and public aggregate passed. |
| T20 | Service enquiry consent and inbox retrieval passed. Newsletter confirmation, suppression and external mail delivery remain open. |
| T21 | Automated HTTP and basic browser smoke complement a full responsive, accessibility, SEO and performance audit. Full audit remains open. |
| T22 | Compose configuration and shell syntax passed. Container runtime, staging, backup restoration and rollback rehearsal remain open. |
| T23 | Content validation rejects paid booking kinds. The repository has no florist recurring, workshop charge or alcohol flow. Review the approved staging catalogue before acceptance. |

See [Progress](PROGRESS.md) for implementation status and [Handover](HANDOVER.md) for merchant approvals.
