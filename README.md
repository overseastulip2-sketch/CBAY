# CBAY

CBAY is a mobile-first multi-vendor marketplace project built with Next.js, React, TypeScript, Express 5, PostgreSQL and Prisma. The existing storefront and account pages are retained; an Express `/api/v1` service now provides account, product search, cart, order reservation, payment event and admin metrics endpoints.

## Important production-readiness notice

This is an implementation foundation, **not a complete production marketplace**. Do not collect real payments or represent an order as paid until a specific eligible payment provider is integrated and its official webhook signature verification, idempotency, settlement/reconciliation and refunds are tested. The generic signed-event endpoint is a framework, not a Stripe/PayPal/local-gateway adapter. Checkout currently reserves inventory and creates a pending order; payment provider checkout-session creation is not implemented. Email verification/password resets, secure image storage, shipping/tax, seller payouts, comprehensive admin actions, and review/return UX are also not implemented. Features will fail closed where payment confirmation is absent. No default administrator credentials are created.

## Setup

Requirements: Node.js 20.9+, npm and PostgreSQL 14+.

1. `cp .env.example .env` and set `DATABASE_URL`.
2. Generate `SESSION_SECRET` using `openssl rand -base64 48` (minimum 32 characters).
3. Run `npm install`.
4. Generate the initial migration against a development database: `npx prisma migrate dev --name init`. Review and commit `prisma/migrations/` before deployment. `npm run db:push` is for disposable local environments only.
5. Run `npm run db:seed` to create categories (no users/admin).
6. Run `npm run dev`. The custom Express server serves the Next.js web app and Express routes.

Express routes: `/api/v1/health`, `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/products`, `/api/v1/categories`, `/api/v1/cart`, `/api/v1/cart/items`, `/api/v1/checkout`, `/api/v1/payments/webhook`, `/api/v1/admin/metrics`.

## Commission and payment integrity

Checkout calculates prices and the 10% commission on the server and snapshots item values; browser-supplied prices are ignored. It creates a pending order and payment intent record, never a paid order. Only an authenticated-by-HMAC webhook event matching the expected payment reference, amount and currency can transition a pending payment to succeeded and create unique commission records. Event IDs are unique. Full refund events reverse commissions via adjustments; canceled/failed orders do not count as commission. The provider integration must be reviewed carefully because providers have distinct signature formats and event semantics. Secrets remain server-side.

The API expects `x-provider-signature: <hex HMAC-SHA256(raw request body, PAYMENT_WEBHOOK_SECRET)>` and JSON `{ "id":"unique-provider-event-id", "type":"payment.succeeded|payment.failed|payment.refunded", "paymentReference":"cbay_<order-id>", "amount":100.00, "currency":"USD" }`. This is a deliberately generic development contract only; real provider adapters must verify according to official provider documentation and should use raw body, replay controls, event lookup, idempotency and reconciliation.

## Environment variables

- `DATABASE_URL`: PostgreSQL connection string.
- `SESSION_SECRET`: random 32+ character signing key; never commit production values.
- `NEXT_PUBLIC_APP_URL`: deployment origin.
- `PAYMENT_PROVIDER`: defaults to `manual`, which disables webhook application.
- `PAYMENT_WEBHOOK_SECRET`: server-only development HMAC secret. Do not use as a substitute for provider-specific verification.
- `PAYMENT_API_KEY`: reserved for a future server-side provider adapter; currently unused.
- `S3_*`: reserved placeholders; product image upload is not active.

## Railway

1. Create a Railway app and PostgreSQL service; set `DATABASE_URL` from the PostgreSQL reference.
2. Set `SESSION_SECRET` to a generated secret and `NEXT_PUBLIC_APP_URL` to the HTTPS deployment URL. Keep `PAYMENT_PROVIDER=manual` until a real adapter is configured.
3. Build: `npm run build`; start: `npm run start`; health check: `/api/health` (Next) or `/api/v1/health` (Express).
4. Create and review a migration locally using `npx prisma migrate dev --name init`, commit migrations, then run `npx prisma migrate deploy` as the Railway release/deploy command before serving traffic.
5. Optional one-time seed: `npm run db:seed`.

## Android WebView

The existing PWA manifest and responsive web design can be installed from Chrome over HTTPS. No APK is included. For WebView packaging, use Android Studio, a WebView limited to the deployed HTTPS origin, disable cleartext traffic and file access, configure safe external links/back navigation, add adaptive icons, test on Android devices, then build and sign an APK/AAB. Keep signing keys outside git.

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. These commands must be run in an environment with network/package installation and PostgreSQL available as needed. Do not infer success from repository edits alone.
