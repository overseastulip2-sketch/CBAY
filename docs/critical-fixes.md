# CBAY repository operational notes

This change preserves the existing Next.js UI and adds security/marketplace API work. It does not activate a payment gateway. The generic webhook contract is not a real provider adapter; do not accept live payments until a provider-specific adapter and its signature/reconciliation process are implemented.

## Migrations and Railway
The repository now includes `prisma/migrations/20261210000000_init/migration.sql` as the initial baseline for the schema at this change. Validate it against a disposable PostgreSQL database before production. Railway runs `npm run db:migrate` as its pre-deploy migration command, then starts the custom Express/Next.js server. Required app variables: `DATABASE_URL`, `SESSION_SECRET` (32+ random chars), `NEXT_PUBLIC_APP_URL`. For storage configure `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_PUBLIC_BASE_URL`. The storage server returns a short-lived signed PUT URL; configure bucket CORS for the deployed origin and exact `Content-Type` headers. The browser uploads bytes directly and no application server accepts raw image payloads. Validate bucket policies and public delivery settings before use. `PAYMENT_REAPER_SECRET` is a private bearer secret for a scheduled expiry job; never expose it client-side.

## Current limitations
Seller/admin JSON routes are added, but the existing UI has not been fully wired to each one. The generic payment event is still not provider-specific and full refunds only are represented. Email verification/reset, provider checkout session, payouts, full admin CRUD/user controls, and delivery/shipping/tax remain outside this phase. Product upload presigning stores the image metadata record before the client confirms the upload; production rollout should add upload completion verification/head-object checks and cleanup jobs.

## Verification
Run `npm install`, `npx prisma validate`, `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build` in a Node 20+ environment. No claim is made that these checks ran in the GitHub file-editing environment.
