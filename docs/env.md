# Environment Variables

Every variable below must be supplied via `.env.local` (web), Google Cloud Secret Manager (functions), or CI secrets. Never commit real values.

| Variable | Where | Purpose | Issued By |
|---|---|---|---|
| `NEXT_PUBLIC_APP_ENV` | web | `dev` \| `staging` \| `prod` | Internal |
| `NEXT_PUBLIC_APP_DOMAIN` | web, functions | Canonical URL for QR approve links | Hosting |
| `NEXT_PUBLIC_USE_EMULATORS` | web | Connect client SDK to local emulators | Internal |
| `NEXT_PUBLIC_FIREBASE_*` | web | Firebase Web SDK config | Firebase Console |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | web | FCM Web Push certificate key | Firebase Console > Cloud Messaging |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | web | App Check reCAPTCHA v3 site key | Google Cloud / Firebase App Check |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | web | Browser-restricted key (Maps JS + Places New) | Google Cloud Console |
| `GOOGLE_MAPS_SERVER_API_KEY` | functions | Server-restricted key (Geocoding + Routes) | Google Cloud Console |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | web | Public Checkout.js key ID | Razorpay Dashboard |
| `RAZORPAY_KEY_ID` | functions | Orders & Refunds API key ID | Razorpay Dashboard |
| `RAZORPAY_KEY_SECRET` | functions | Signature verification & API secret | Razorpay Dashboard |
| `RAZORPAY_WEBHOOK_SECRET` | functions | Webhook HMAC verification secret | Razorpay Dashboard > Webhooks |
| `FAST2SMS_API_KEY` | functions | SMS OTP API key | Fast2SMS |
| `FAST2SMS_SENDER_ID` | functions | DLT-approved sender ID | Fast2SMS / DLT |
| `FAST2SMS_DLT_TEMPLATE_ID` | functions | DLT-approved OTP template ID | Fast2SMS / DLT |
| `OTP_HMAC_SECRET` | functions | 32+ byte random HMAC key for OTP hashes | Secret Manager |
| `QR_TOKEN_HMAC_SECRET` | functions | 32+ byte random HMAC key for QR tokens | Secret Manager |
| `ZOHO_SMTP_HOST` / `PORT` / `USER` / `PASS` / `FROM_EMAIL` | functions | Transactional email SMTP via nodemailer | Zoho Mail |
