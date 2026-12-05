# Hostinger VPS deployment

The repository includes a staging Compose stack with Caddy, Next.js, a Medusa API, a Medusa worker, a one-shot migration service, PostgreSQL and Redis. Only the proxy binds public ports. Staging defaults to noindex. Use separate merchant-owned staging and production credentials, storage and databases. The current payment configuration accepts Stripe test mode only. [Medusa self-hosting](https://docs.medusajs.com/learn/deployment/general) · [Compose services](https://docs.docker.com/reference/compose-file/services/)

## Deploy to a Hostinger VPS (step by step)

This path needs only a Hostinger VPS and a domain. Images are built on the server (`deploy/compose.build.yml`) and uploaded photos are stored on the server in a backed-up Docker volume (`FLORIST_MEDIA_STORAGE=local`). The reference sections below cover registry releases, S3 storage and the full checklist.

1. **VPS.** Choose an Ubuntu 24.04 LTS plan with at least 2 vCPU and 8 GB RAM (4 vCPU recommended; building the images needs the memory). Pick the data centre closest to Melbourne that the plan offers. In hPanel, open the firewall for ports 22, 80 and 443 only.
2. **DNS.** Create two A records pointing to the VPS IP address, for example `shop.example.com.au` (storefront) and `api.example.com.au` (API and Admin). Wait until both resolve.
3. **Docker.** Connect with SSH and install Docker Engine with the Compose plugin (Hostinger's Docker template, or `curl -fsSL https://get.docker.com | sh`). Install `git` and `restic`.
4. **Code.** `git clone https://github.com/<owner>/Flowers-Center-Toorak.git /opt/flowers` and `cd /opt/flowers/deploy`.
5. **Settings.** Copy each example: `for f in .env backend.env storefront.env postgres.env redis.env; do cp "$f.example" "$f"; done`, then `chmod 600 *.env .env`. Fill in:
   - `.env`: `STORE_HOST`, `API_HOST`, `TLS_EMAIL`, `NEXT_PUBLIC_MEDUSA_BACKEND_URL=https://<API_HOST>`, `NEXT_PUBLIC_BASE_URL=https://<STORE_HOST>`. Keep `INDEXING_POLICY=noindex, nofollow` until launch.
   - `postgres.env` and `redis.env`: strong passwords. Use the same values in `DATABASE_URL` and `REDIS_URL` in `backend.env` (hosts `postgres` and `redis`).
   - `backend.env`: `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` with the two HTTPS addresses; independent random `JWT_SECRET`, `COOKIE_SECRET` and `FLORIST_CHECKOUT_SECRET` (`openssl rand -hex 32` each); `FLORIST_TERMS_VERSION`; `MEDUSA_BACKEND_URL=https://<API_HOST>`; `FLORIST_MEDIA_STORAGE=local`. Leave Stripe and mail empty until their accounts are ready.
6. **Start the backend first.** `docker compose -f compose.yml -f compose.build.yml up -d --build postgres redis migrate medusa-server medusa-worker caddy`. The first build takes several minutes.
7. **Owner account and keys.** Create the owner: `docker compose exec medusa-server medusa user -e <owner email> -p '<strong password>'`. Sign in at `https://<API_HOST>/app` and:
   - set the store name under Settings → Store;
   - create a sales channel for the website (Settings → Sales Channels) and a publishable API key linked to it (Settings → Publishable API Keys);
   - copy the owner user ID (Settings → Users).
   Put the owner ID in `FLORIST_OWNER_USER_ID` and the sales channel ID in `FLORIST_CHECKOUT_SALES_CHANNEL_ID` in `backend.env`; put the sales channel ID, checkout secret and terms version in `storefront.env`; put the publishable key in `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `.env`.
8. **Start everything.** `docker compose -f compose.yml -f compose.build.yml up -d --build`. Check `docker compose ps` shows every service healthy and that `migrate` exited with code 0. Open `https://<STORE_HOST>/au`.
9. **Store setup in Admin.** Add the region and prices (AUD), stock location, shipping options, delivery rules in Florist calendar, products and photos, pages in Storefront content and the details in Site settings.
10. **Backups.** Set `RESTIC_REPOSITORY` and `RESTIC_PASSWORD_FILE` for an off-site repository and schedule `deploy/backup.sh` nightly with cron. It backs up the database and the uploaded images. Rehearse a restore with `deploy/verify-restore.sh` before launch.
11. **Updates.** `git pull`, then `docker compose -f compose.yml -f compose.build.yml up -d --build`. Migrations run automatically before the new backend starts. Rebuild after changing any `NEXT_PUBLIC_*` value, because the storefront bakes them in at build time.
12. **Launch.** Only after the merchant's written approval: Stripe live keys (after the test-mode proof), mail sender verified, `INDEXING_POLICY=index, follow` in `.env`, `FLORIST_SITE_INDEXABLE=true` in `storefront.env`, then rebuild.

## Reference: host and configuration

1. Provision the merchant-approved Hostinger VPS and patch the operating system. Install Docker Engine, the Compose plugin and restic. Limit SSH to authorized operators and expose only HTTP and HTTPS to the public. Point approved test DNS names to the VPS. Keep staging access controlled at the network perimeter while allowing the signed Stripe webhook path.
2. Copy the five examples in `deploy/` to `.env`, `backend.env`, `storefront.env`, `postgres.env` and `redis.env` beside the Compose file. Set files to owner-only access. Set distinct database, Redis, JWT, cookie and checkout secrets. Use the same checkout signing secret, sales channel and terms version on both apps. Ensure the native sales channel, supported stock location, shipping option, AU region and owner have been provisioned with approved or strictly synthetic staging data before opening traffic.
3. Use an environment-specific Next build with the public Store URL, backend URL, publishable key, optional Stripe test publishable key and approved media host. The backend runtime uses the matching Stripe test secret and the endpoint's signing secret. Start with mail disabled and use approved test addresses when enabling it. Core provider secrets are supplied at runtime.
   Uploaded images need S3-compatible storage: the backend refuses to start in production without `FLORIST_MEDIA_HOST`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`. Serve the bucket publicly on the media host (public-read objects, or set `S3_DISABLE_ACL=true` and grant reads with a bucket policy when the bucket enforces object ownership), and give the access key only put, get and delete on that bucket. Files are stored as WebP with a one-year immutable cache header. Build the storefront with the same `FLORIST_MEDIA_HOST` so Next.js can optimise those images.
4. Build each target from the same reviewed revision and publish to the merchant-approved registry using its release process. Record both immutable digests in `deploy/.env`. CI checks code and builds candidate images when the workflow is available on GitHub. A published release and deployment require separate authorization.
5. From `deploy/`, run `docker compose config --quiet`, then `docker compose pull` and `docker compose up -d`. Verify the migration exited successfully and the API, storefront and worker are healthy. Verify origin, certificate, Caddy headers, route availability and background processing independently of the container health checks.

Run the image builds from the repository root.

```sh
docker build -f deploy/Dockerfile --target backend -t flowers-backend:candidate .
docker build -f deploy/Dockerfile --target storefront -t flowers-storefront:candidate \
  --build-arg NEXT_PUBLIC_BASE_URL \
  --build-arg NEXT_PUBLIC_MEDUSA_BACKEND_URL \
  --build-arg NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY \
  --build-arg NEXT_PUBLIC_STRIPE_KEY \
  --build-arg FLORIST_MEDIA_HOST .
```

Before a new release, check that the migration can operate with the previous revision during the rollout or take a planned maintenance window. Validate PostgreSQL recovery and run the Stripe acceptance flows with test data on the staged release. Check [the test report](TEST_REPORT.md) for open acceptance tests and the [runbook](RUNBOOK.md) for rollback.

## Cost and ownership

| Service | Account owner | Pending input |
|---|---|---|
| Hostinger VPS and DNS | Merchant or nominated IT owner | Plan, region, budget, domain access and renewal contact |
| Application image registry and repository | Merchant's approved maintainer | Private access and release retention. The original public push had an explicit exception. |
| Stripe | Merchant | Test keys and webhook setup first. Live setup requires separate approval and implementation review. |
| Object storage and media domain | Merchant | Region and access, versioning, backup and media rights |
| Transactional email | Merchant | Verified sender domain, approved recipients and service plan |
| Off-site backups and monitoring | Merchant or authorized operator | Repository, retention, restore target and incident contacts |

Record actual quotes and ownership during handover. The current release work is local and VPS, DNS, TLS, deployed integration and recovery results are pending.

Keep `FLORIST_NEWSLETTER_ENABLED=false` until the merchant approves the signup text and retention policy and the Resend sender is verified. For an approved deployment, enable the flag on both apps and configure an independent backend `FLORIST_NEWSLETTER_KEY`, the canonical HTTPS `FLORIST_NEWSLETTER_ORIGIN` and a consent version. Keep the signing key available for existing unsubscribe links even if new signup is paused. [Resend sender documentation](https://resend.com/docs/dashboard/domains/introduction)
