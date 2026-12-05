# Development roadmap

Each row ends at a review gate. Local development has continued through the later phases. [Progress](PROGRESS.md) records completed slices, open engineering work and merchant-dependent gates. Staging and production activation require separate authorization.

| Phase | Delivery sequence | Exit evidence |
|---|---|---|
| 00 – Baseline | Pin starter and tools. Audit dependencies, code and entry points. Run isolated native demo. Document scope, architecture and visual direction. Rebrand, scan, initialize and publish the new repository. | Review baseline results and open issues. Verify one root commit, matching local/remote `main`, one remote and retained licence. |
| 01 – Commerce foundation | Add isolated AU/AUD seed and sales-channel settings, native catalogue and inventory, profile/variant taxonomy and gift eligibility model. Establish test conventions and official Stripe test proof. Prove native shipping, roles and cart hooks. | Native product admin loop and basic Stripe test purchase. Prove money, stock and entry-point behavior. |
| 02 – Premium storefront | Obtain visual direction review. Build design tokens, navigation, home blocks shell, product discovery, PDP, cart and account UI over native flows. Admin configuration and publication follow P5. | Review original responsive home/category/PDP/cart/account/service/calendar examples. Keyboard and mobile passes for implemented slices. |
| 03 – Florist engine | Ship zone/rules preview, Melbourne calendar, delivery and pickup offerings, atomic holds, linked gifts and recipient, preparation/fulfillment Admin. | T03–T08 and T17 subsets. Parallel last-slot/stock tests, boundary and DST evidence. |
| 04 – Checkout and payments | Wire guest flow, terms, authoritative confirmation, validated native payment/webhooks, outbox email, exception recovery and refund workflow. | T01–T13 and T17–T18, plus amounts, failed capture and replay proof. Test mode only. |
| 05 – Merchant CMS and services | Ship revisions, home/menus/pages/blog, media/redirects/SEO, moderated reviews, service enquiries, marketing consent, reports and enforced staff access. | T02, T13–T16, T19–T21. Merchant can update catalogue, content and rules through Admin. |
| 06 – Conditional scope | Record separate approvals. Add approved booking or Stripe Billing/restricted goods as separate slices with safe defaults. | T23 passes for disabled features. Approved features have dedicated acceptance, operations and rollback evidence. |
| 07 – Production hardening | Build CI images and Hostinger Compose stack. Stage data and Stripe test mode. Verify monitoring, backup/restore, rollback, accessibility, security and load. | T21–T22, dependency and secrets scans, merchant UAT, explicit launch sign-off. |
| 08 – Launch and handover | Merchant-approved live data, keys, DNS/TLS and production smoke. Reconcile Stripe and verify worker, backups and ownership. Train staff and transfer runbook. | Merchant accepts release and owns access, exports, billing, operations and incident contacts. |

The critical path runs from florist quote and reservation through Stripe reconciliation, staging recovery and launch. [Deployment](DEPLOYMENT.md) and [Runbook](RUNBOOK.md) describe the proposed VPS setup and recovery checks. [Handover](HANDOVER.md) records the merchant decisions and sign-offs needed for release.
