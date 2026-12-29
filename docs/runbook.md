# Operations Runbook

## Go-Live Checklist
1. Confirm Firebase project is on **Blaze** plan with budget alerts at ₹500 and ₹1,500/month.
2. Restrict Google Maps browser key by HTTP referrer and API (`Maps JavaScript API`, `Places API (New)`).
3. Restrict Google Maps server key by API (`Geocoding API`, `Routes API` in Phase C).
4. Enable App Check (reCAPTCHA v3) on Auth, Firestore, Storage, and Cloud Functions.
5. Enroll TOTP MFA on every admin account.
6. Bind secrets (`OTP_HMAC_SECRET`, `QR_TOKEN_HMAC_SECRET`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FAST2SMS_API_KEY`, `ZOHO_SMTP_PASS`) in Secret Manager.
7. Switch Razorpay keys from test to live mode only after passing all Phase A–C acceptance checks.
8. Deploy Firestore rules, Storage rules, indexes, functions, and web app.
9. Run `node scripts/seed.mjs` (or verify initial `config/app` document in Firestore).

## Next.js Hosting Note
Because `web/` uses dynamic App Router routes (`/service/[id]`, `/bookings/[id]`, `/chat/[id]`, `/rate/[id]`, `/book/[id]`), deploy via Firebase App Hosting / Cloud Run SSR or configure Firebase Hosting Web Frameworks integration (`firebase experiments:enable webframeworks`).

## Backup & Restore
- Backup: `node scripts/backup.mjs` (creates timestamped JSON dump in `backups/`).
- CSV export: `node scripts/export.mjs <collection>`.
- Production: enable scheduled Firestore managed exports to a Cloud Storage bucket with 30-day lifecycle retention.

## Incident Response
### Payment Failure / Webhook Backlog
1. Check Cloud Functions logs for `razorpay_webhook_invalid_signature` or `5xx` responses.
2. Verify `RAZORPAY_WEBHOOK_SECRET` matches Razorpay Dashboard.
3. Replay missed events safely from Razorpay Dashboard — `razorpayWebhook` deduplicates by `x-razorpay-event-id`.

### Matching Stall / Unfilled Queue
1. Open `/admin/unfilled` and assign approved providers manually with one click.
2. Check Cloud Scheduler job `matchingTick` execution logs.
3. Temporarily pause new bookings via `/admin/settings` → `bookingEnabled = false` if needed.
