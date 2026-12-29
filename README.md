# PINGME (Part 2)

Full-stack home services marketplace monorepo built with **Next.js 14**, **TypeScript strict**, **Tailwind CSS**, and a **100% Node.js 20 Cloud Functions** backend on Firebase.

## Monorepo Layout
```
web/            Next.js 14.2.15 App Router (customer & admin routes)
functions/      Cloud Functions 2nd gen (Node 20, TypeScript)
shared/         Pure types, Zod schemas, pricing, commission, coupons, state machine, filters
rules/          firestore.rules, storage.rules, firestore.indexes.json, rules unit tests
scripts/        Node.js seed, backup, and CSV export utilities
docs/           BUGS.md, CHANGELOG.md, env.md, runbook.md
.github/        GitHub Actions CI workflow
```

## Quick Start (Dev)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` → `web/.env.local` (and set emulator values).
3. Start Firebase Emulators (requires Java 11+):
   ```bash
   npm run dev:emulators
   ```
4. Seed initial config, categories, services, zones, coupons, and commission rules:
   ```bash
   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run seed
   ```
5. Run the web app:
   ```bash
   npm run dev:web
   ```

## Scripts
- `npm run build` — build `shared`, `functions`, and `web`
- `npm run typecheck` — strict TypeScript check across all packages
- `npm run lint` — ESLint (`next/core-web-vitals`, `--max-warnings=0`)
- `npm test` — Vitest unit tests (`shared` + `functions`)
- `npm run test:rules` — Firestore rules tests (requires Java emulator)
- `npm run test:e2e` — Playwright responsive + axe checks across all 6 viewports
