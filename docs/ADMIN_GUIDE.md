# Merchant Admin guide

## Catalogue and prices

Use Products in Medusa Admin to create drafts, add variant sizes, set AUD prices, assign the storefront sales channel and publish. Use native Inventory to track stock at the linked location and native Collections, Categories and Promotions for merchandising. The Florist product panel adds flower types, occasions, colours, lead time, care and substitution guidance. Select linked gifts by the SKU of an existing native variant. In the gift product's profile, enable **Only sell this product as a linked gift** to prevent a standalone purchase.

## Delivery calendar

Open **Florist operations** to review today's and tomorrow's booking counts, booking exceptions, the notification queue and the pending enquiry and review counts.

Open **Florist Calendar**. Choose a Melbourne date to view bookings and exceptions. A service rule links a Medusa stock location and shipping option to postcodes or a pickup location, reservable times, cutoffs and capacity. The current scoped checkout expects one stock location for the sales channel.

For variable rates, attach the `florist_rate` fulfillment provider to the stock location in Medusa. Create a **Calculated** shipping option for the correct profile and zone, then select it in the florist rule. Fixed-price options continue to require the native amount to match the florist quote. Use **Preview as enabled** in the rule form to test the selected date and enter a postcode, suburb and discounted merchandise subtotal. The preview leaves the saved rule unchanged.

The minimum and base-fee waiver use discounted merchandise before tax and shipping. A date surcharge still applies above the waiver threshold. Medusa applies any applicable shipping tax to the calculated rate. Approve these policies with the merchant before configuring live fees. [Medusa shipping options](https://docs.medusajs.com/resources/commerce-modules/fulfillment/shipping-option)

To offer pickup, give the native stock location a complete public Australian address and create a native pickup fulfillment set and shipping option. In Florist Calendar, enable a pickup rule linked to that option and location. Shoppers can select the location, enter the collector and billing details, and choose a date and time. Treat the shop address on the order as the collection point.

Use a date override for a closure or a one-day schedule change. Review affected outstanding bookings before editing active rules. A committed booking retains its original quote. When printing preparation cards, respect the anonymity flag and keep purchaser information out of recipient-facing materials. Use Medusa Orders for payment capture, cancellations and refunds. The calendar represents florist operations and has its own permitted transitions.

Under **Preparation sheets and labels**, select a Melbourne date, location, method and preparation status. A preparation sheet shows paid items and the gift card note. Delivery labels show recipient addresses. The CSV contains order references, scheduling and item quantities. Collect printed sheets and address labels at the printer and handle them under the store's retention policy.

To move a confirmed booking, first agree the new date with the customer. In the booking, open **Reschedule with the customer's agreement**, choose the date and time, record the agreement and confirm. The calendar applies the same opening days, cutoff, lead time and capacity as checkout and refuses a full or closed date. Bookings that are ready or fulfilled cannot be moved. The customer keeps the fee they paid; if a different fee was agreed, use a native order edit. Each move is listed under the booking and in the audit log.

In the calendar, review access notes, requested timing and permission for safe drop. Fulfillment preparation requires verified native capture. To free a future booking after a cancellation, complete the financial action in native Medusa Orders first, then choose **Release capacity after cancellation** and record the reason. The calendar verifies the final native payment state and records who released the slot and when.

When a delivery is ready, open **Record courier handoff** under the booking and enter the courier or driver, with an optional reference and tracking link. When it arrives, open **Record delivery** and enter who received it or where it was left, with an optional photo and notes; for pickups use **Record collection**. Saving marks the order fulfilled and sends the customer the completion email. Correct a handoff any time before delivery is recorded.

## Reports and audit

Open **Florist reports** and choose a period of up to 92 days. Sales use the Melbourne date the order was placed and exclude cancelled, draft and archived orders. Net captured is captured payment less refunds. The capacity table compares confirmed bookings with the capacity offered on open days. Export orders, products or capacity as CSV; exports leave out customer and recipient contact details. Use the accountant-approved basis for tax reporting.

**Florist audit log** shows who changed delivery rules, date overrides, booking status and dates, released capacity, published content, redirects, review and enquiry decisions, and product profiles, with the reason where one is required. Native prices, refunds and staff accounts are recorded in their own Medusa screens.

## Content and service enquiries

Open **Media library** to upload images for pages and menus. Choose one or more JPEG, PNG, WebP, AVIF, HEIC or GIF files of up to 15 MB each and describe them for screen readers. Every image, including product photos added on a product, is resized to fit 2560 px, has location data removed and is saved as WebP. SVG files are not accepted. Edit a description at any time. An image that is still used on a draft, a published page or the site settings cannot be deleted; replace it there first.

Open **Site settings** to manage the announcement bar, contact details, opening hours, social links, extra header menu links, footer columns and footer note. The storefront shows changes within a minute. An enabled announcement here replaces an announcement block on the home page.

Home and page blocks include featured products (from a collection, or chosen products in the order entered), image tiles and service cards. Use **Choose image** on a block to pick from or upload to the media library.

Open **Florist Content**, enter a page handle and choose the document type. Add or reorder structured blocks and save a draft. Review the Admin preview before publishing. The public storefront reads the published revision. Unpublish removes it from the public route, and rollback selects a previously saved revision. Choose images from the media library and keep their descriptions accurate. Preview assets and synthetic policies remain local to development.

Open **Florist redirects** to send an old address to its replacement, for example `/products/old-name` to `/products/new-name`. Renaming a product or collection adds a redirect automatically. Removing a redirect makes the old address show a not found page.

The enquiry inbox groups submissions by status. Verify any needed follow-up through the store's approved support channel. Protect every contact detail and apply the merchant's retention policy. The reviews queue accepts submissions associated with captured purchases. Moderate the copy and publish or reject it. Published ratings use approved reviews only.

## Access and release

**Forgotten password.** On the Admin login page choose **Reset**, enter the account email and open the link in the email within 15 minutes to choose a new password. If nothing arrives, check spam and ask again; each request sends a new link. The email needs the store's email sending (Resend) to be switched on. If it is off, someone with server access can create a new Admin user with `npx medusa user -e <email> -p <password>` and put the new user ID in `FLORIST_OWNER_USER_ID`.

Customers who cannot sign in can choose **Forgot your password?** on the storefront account page. They receive a link that works once within 15 minutes. Staff never need to see or set a customer's password.


Custom screens are restricted to the configured owner. Staff access, native permission enforcement and all delegated roles require a separate approval and end-to-end check. Keep credentials with the merchant's authorized deployment operator. See the [runbook](RUNBOOK.md) for payment exceptions and the [handover checklist](HANDOVER.md) for approvals.
