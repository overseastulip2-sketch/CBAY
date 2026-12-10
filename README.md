# CBAY

Mobile-first bilingual (English/Urdu) multi-vendor marketplace foundation built with Next.js, TypeScript, PostgreSQL and Prisma.

## Current implementation status

This repository contains a working storefront shell, responsive product browsing backed by active database listings, account registration and login with bcrypt password hashing and signed HTTP-only sessions, role-aware seller/admin pages and APIs, seller product draft creation, cart API, PostgreSQL/Prisma schema, commission arithmetic, health endpoint, tests, and an installable PWA manifest. The sample landing-page items are explicitly illustrative and do not represent purchasable inventory.

**Not production-complete:** provider-specific payment processing and webhook event application, order creation/checkout, email verification/password reset delivery, image storage/upload, return/refund workflows, automated payout execution, and full administrative operations require external service setup and further implementation. Checkout is fail-closed and cannot mark an order paid. Admin accounts are never seeded or given a public default password. Do not accept real orders until payment/provider, order, tax, shipping, refund and payout workflows are implemented and reviewed.

## Requirements

- Node.js 20.9+
- PostgreSQL 14+
- npm

## Local setup

1. `cp .env.example .env` and set `DATABASE_URL` to a PostgreSQL database.
2. Generate a strong session secret: `openssl rand -base64 48`; set `SESSION_SECRET` (minimum 32 characters).
3. Install dependencies: `npm install`.
4. Apply schema: `npx prisma migrate dev --name init` (or `npm run db:push` for disposable development databases).
5. Seed categories: `npm run db:seed`.
6. Run `npm run dev`, then visit `http://localhost:3000`.

The seed creates only categories. It creates no demo user or admin credentials. To create an admin, first register a trusted account and promote its role through a controlled database operation; audit and protect this action.

## Environment

See `.env.example`. `DATABASE_URL` and `SESSION_SECRET` are required for database-backed accounts. `NEXT_PUBLIC_APP_URL` is the canonical deployment URL. S3 fields are placeholders; uploads are not active. `PAYMENT_PROVIDER=manual` deliberately disables payments. Provider credentials/webhook secret must never be exposed to the browser. The included webhook endpoint only validates the documented CBAY HMAC signature shape; it does not yet update payments/orders and is not a substitute for provider-specific verification.

## Checks

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`

Run all checks before deployment. This GitHub editing environment cannot execute these commands; no successful build/test result is asserted here.

## Railway deployment

1. Create a Railway project and attach a PostgreSQL service.
2. Add the application service from this repository and configure `DATABASE_URL` from the PostgreSQL service reference.
3. Set `SESSION_SECRET` to a new random value (32+ characters), `NEXT_PUBLIC_APP_URL` to the public HTTPS URL, and `NODE_ENV=production` (Railway sets this for production deployments).
4. Set build command to `npm run build`, start command to `npm run start`, health check path to `/api/health`.
5. Run `npx prisma migrate deploy` as a release/deploy step after adding reviewed migration files. No migrations are currently checked in; create and review an initial migration with `npx prisma migrate dev --name init` against a development database, commit `prisma/migrations`, then deploy it.
6. Optional category seed: run `npm run db:seed` once against the production database.
7. Configure a supported payment provider only after implementing its adapter, provider-specific signature validation, idempotency, reconciliation and refund handling. Do not set live credentials to make the current placeholder endpoint appear enabled.

## Android / PWA

The web app provides a web manifest, theme metadata, responsive mobile navigation and an SVG icon. Deploy over HTTPS, then install from Chrome on Android using **Install app** / **Add to Home screen**. No APK is included or claimed. To package as an Android WebView app, create a separate Android Studio project, add a WebView targeting the deployed HTTPS origin, enable JavaScript only as required, use HTTPS-only navigation, disallow cleartext traffic and external file access, configure intents/deep links, add Android adaptive icons, test back navigation/offline/network states and build/sign a release APK or AAB with private signing keys. Keep signing keys outside this repository.

## Security notes

Passwords use bcrypt; session cookies are HTTP-only, SameSite=Lax and Secure in production. Inputs are schema-validated and login/register endpoints use a basic per-process rate limiter. For horizontally scaled production, replace it with a shared store (e.g. Redis), add CSRF/origin policy, email verification, security monitoring, and comprehensive abuse controls. Seller listings require approved seller status and are created as drafts. Prices/commission values are server-owned. Commission calculation is 10% of item line value and should be recorded only when an eligible payment/order is confirmed; this code does not yet create commission ledger entries. Never store card data.
