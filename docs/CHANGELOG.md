# Changelog

## Phase A (2026-12-29)
- Restructured Part 1 Next.js app into npm workspaces monorepo (`web/`, `functions/`, `shared/`, `rules/`, `scripts/`, `docs/`).
- Built pure `@pingme/shared` package with types, Zod schemas, pricing engine, commission engine, coupon evaluator, cancellation/refund calculator, booking state machine, chat/notes filter, OTP rate limiter, zone matching, and formatting utilities + Vitest suite.
- Authored `rules/firestore.rules`, `rules/storage.rules`, `rules/firestore.indexes.json`, and emulator rules test suite.
- Built Node.js 20 Cloud Functions 2nd gen backend (`auth`, `bookings`, `payments`, `admin`, `triggers`, `scheduled`, and Fast2SMS/Zoho/Razorpay/Maps integrations).
- Upgraded all customer routes to use responsive breakpoints (320px–1440px+), repository layer (`web/src/lib/repo.ts`), Firebase Auth custom tokens, QR sign-in + approval screen, printable receipts, offline banner, and PWA install prompt.
- Built responsive admin core (`/admin/*`) with role/TOTP layout guard, Recharts dashboard, catalogue versioning, pricing drafts/publish, internal commission calculator, bookings/dispatch, unfilled queue, coupons, refunds, support inbox, content manager, providers, zones, settings kill switches, team management, and append-only audit log with CSV export.
- Added Node-only scripts (`seed.mjs`, `backup.mjs`, `export.mjs`), Playwright 6-viewport + axe smoke suite, GitHub Actions CI workflow, and docs.

## Phase B (2026-12-29)
- Added pure provider matching & ranking engine (`shared/src/matching.ts`) + unit tests.
- Added provider Cloud Functions (`providerSaveProfile`, `uploadProviderDocument`, `providerRegisterFcmToken`, `providerToggleOnline`, `providerSaveAvailability`, `providerRespondToOffer`, `providerUploadJobPhoto`, `providerUpdateStatus`) and automated offer dispatch in `matchingTick` and `onBookingWrite`.
- Built `(provider)` route group: `/provider`, `/provider/login`, `/provider/onboarding`, `/provider/permissions`, `/provider/availability`, `/provider/jobs/[id]` (with device-side image compression), `/provider/earnings`, `/provider/tier`, `/provider/support`, and full-screen `IncomingJobOverlay` with looping sound & vibration.

## Phase C (2026-12-29)
- Added pure location throttling (30s / 50m) & nightly tier grading (`shared/src/tiers.ts`) + unit tests.
- Added `providerUpdateLocation`, `reliabilityAndTierGrade`, `adminGeneratePayoutBatch`, `adminReconcileSettlement`, `adminCreateRouteLinkedAccount` (feature-flagged), and `providerUploadDeliverable` (feature-flagged).
- Wired live provider location sharing & customer tracking during `en_route` and `in_progress`, plus `/admin/payouts` and `/admin/reports`.
