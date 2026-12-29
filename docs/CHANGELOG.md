# Changelog

## Phase A (2026-12-29)
- Restructured Part 1 Next.js app into npm workspaces monorepo (`web/`, `functions/`, `shared/`, `rules/`, `scripts/`, `docs/`).
- Built pure `@pingme/shared` package with types, Zod schemas, pricing engine, commission engine, coupon evaluator, cancellation/refund calculator, booking state machine, chat/notes filter, OTP rate limiter, zone matching, and formatting utilities + Vitest suite.
- Authored `rules/firestore.rules`, `rules/storage.rules`, `rules/firestore.indexes.json`, and emulator rules test suite.
- Built Node.js 20 Cloud Functions 2nd gen backend (`auth`, `bookings`, `payments`, `admin`, `triggers`, `scheduled`, and Fast2SMS/Zoho/Razorpay/Maps integrations).
- Upgraded all customer routes to use responsive breakpoints (320px–1440px+), repository layer (`web/src/lib/repo.ts`), Firebase Auth custom tokens, QR sign-in + approval screen, printable receipts, offline banner, and PWA install prompt.
- Built responsive admin core (`/admin/*`) with role/TOTP layout guard, Recharts dashboard, catalogue versioning, pricing drafts/publish, internal commission calculator, bookings/dispatch, unfilled queue, coupons, refunds, support inbox, content manager, providers, zones, settings kill switches, team management, and append-only audit log with CSV export.
- Added Node-only scripts (`seed.mjs`, `backup.mjs`, `export.mjs`), Playwright 6-viewport + axe smoke suite, GitHub Actions CI workflow, and docs.
