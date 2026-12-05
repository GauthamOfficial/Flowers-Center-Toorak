# Operations and recovery runbook

## Daily checks

Check the storefront's `/api/health`, Medusa's `/health`, the migration exit code and container health. Confirm that the worker actually processes booking and notification jobs. Review the florist calendar for paid bookings and exceptions. Compare native payment and Stripe records before preparing or handing over an order. Monitor certificate expiry, disk space, PostgreSQL and Redis state, backup age, and queue exceptions.

## Payment or capacity incident

1. Record the UTC time and scoped cart, order, reservation and payment references. Restrict the incident record and exclude credentials, raw provider payloads and recipient details.
2. Pause affected fulfillment or new checkout traffic when payment or capacity integrity is uncertain. Look up the Stripe intent and Medusa payment state independently. A pending or exception booking can still be reserving capacity.
3. Verify whether the native order exists and whether Medusa's reconciliation linked it before taking any financial action. Check the original quote, capacity and merchant agreement. Use the authorized Medusa and Stripe controls to void or refund if appropriate. Record the merchant decision and confirm the provider and native records agree.
4. Contact the purchaser with approved wording. Reopen traffic after checkout, payment, queue and slot checks pass. Keep confirmed orders visible while recovering.

Unresolved payment exceptions preserve their allocation. Once Medusa records a cancelled native order and confirms any required refund or authorization cancellation, the owner can release a future, unfulfilled booking in Florist Calendar. The release records the owner, time and reason, and a retry returns the original release record. Exceptions without a reconciled order remain allocated for investigation. Automated recovery of orphaned provider payments awaits Stripe testing and approval.

## Backup and restore

Configure a merchant-owned independent, encrypted restic repository with scoped credentials and a separate recoverable repository password file. Schedule `deploy/backup.sh` and monitor its outcome. The script exports PostgreSQL in custom format and checks the archive and repository. Preserve approved S3 objects with provider versioning and recovery policies. Securely retain the runtime configuration, image digests and DNS records separately.

On an isolated staging or recovery host, run `deploy/verify-restore.sh latest` after selecting the correct restic repository. It restores into a new database and verifies a core table. Then boot the release against that database in isolation with external notifications and payment callbacks disabled, verify product, order and booking counts and compare a synthetic checkout against expectations. Assess the achieved recovery time and recovery point. Keep independent approval and recorded evidence before retiring data or changing production routing.

## Rollback, rotation and offboarding

- Preserve the rollback image digests and the pre-release snapshot before changing a release. For compatible schemas, reselect the known good image digests and rebuild the service set with Compose. For incompatible schemas, restore to a separate verified database, reconcile orders and payments created after the backup, then switch routing with merchant approval.
- Caddy manages TLS on approved domains. Watch expiry and renewal errors, confirm DNS and firewall access, and retain the Caddy data volume. Record registrar ownership and transfer contacts.
- Rotate payment, media, email, backup and registry credentials with the merchant. Coordinate token, cookie and checkout signing rotation with a quiet period because existing sessions or grants may stop working.
- During offboarding, transfer runbooks, ownership records, restore evidence and approved exports. Confirm the merchant can independently access all services. Revoke former operator access and retire retained credentials and data according to the approved procedure.
