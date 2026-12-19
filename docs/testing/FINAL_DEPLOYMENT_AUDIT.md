# PathWise — Final Production Deployment Audit

**Audit Date:** 2026-12-18  
**Project Path:** `D:\projects\PathWise`  
**Git Checkpoints:** `backup/pre-remediation-2026-12-18`, `backup/pre-ultimate-2026-12-18`  
**Admin Dashboard:** Intentionally excluded.

---

## 1. Newly Found & Fixed Multi-Worker Production Bugs (`BUG-P01`–`BUG-P05`)
- **`BUG-P01` (Critical):** `otp_service.py` now supports shared Redis storage (`ex=300` TTL) for multi-worker deployments plus constant-time `secrets.compare_digest`.
- **`BUG-P02` (High):** `email_service.py` now respects `SMTP_FROM` (critical for Brevo/SendGrid/Resend) and supports `SMTP_SSL` on port `465`.
- **`BUG-P03` (Critical):** Added missing `cloudinary`, `httpx`, `redis`, and `sentry-sdk` to `backend/requirements.txt` (previously `Dockerfile` would crash with `ModuleNotFoundError: cloudinary`).
- **`BUG-P04` (High):** `src/services/apiClient.js` no longer embeds `http://127.0.0.1:8002/api/v1` in production builds and adds `45s` timeout to `apiFormRequest`. Verified with simulated prod build (`PROD_BUNDLE_CLEAN_OK`, `PROD_API_URL_INJECTED_OK`).
- **`BUG-P05` (Medium):** Added `validate_production_config()`, wildcard CORS filtering, `backend/.dockerignore`, `WEB_CONCURRENCY` in `Dockerfile`, `render.yaml` Blueprint (Docker API + managed Redis `keyvalue`), `.env.example` cleanup, and removed deprecated `HTTP_413_REQUEST_ENTITY_TOO_LARGE`.

---

## 2. External Blockers & Missing Access
- **CLIs Available Locally:** `node`, `npx` (`firebase`, `vercel`, `gcloud`, `docker`, `redis-cli` are not installed globally).
- **Vercel Plugin:** Installed, **waiting on user sign-in**.
- **Firebase Rules & Service Account (`BUG-F01`):** `database/firestore.rules` deployed live (`LIVE_FIRESTORE_RULES_VERIFIED_OK`), `D:\secure\pathwise-service-account.json` configured (`FIRESTORE_ADMIN=YES`), all `6` legacy student PDFs migrated/archived to `type="private"` (`AUDIT_TOTAL_PUBLIC=0`, all 6 old public URLs `404`, `invalidate=true` enabled on `/materials/delete`). *(Reminder: rotate the pasted key in GCP Console.)*
- **Open Code Bugs Remaining:** **`0`** (all `BUG-F01`–`BUG-F08` and `BUG-P01`–`BUG-P05` are **FIXED & VERIFIED**).
- **Deployment Targets:** Render (backend + Redis) and Vercel (frontend) Blueprints/configs (`render.yaml`, `vercel.json`, `backend/Dockerfile`) are prepared but **not yet deployed** (no live URLs exist yet).
- **Email / DNS / Backups:** Production transactional SMTP + `SPF`/`DKIM`/`DMARC`, `SENTRY_DSN`, and Blaze Firestore backups require external account credentials/billing approval.

---

## 3. Final Deployment Gate Decision

**DECISION: `STATE 1: LOCAL REVIEW READY`** *(NOT `STAGING READY` and NOT `PRODUCTION READY`)*

- **Verified:** All essential workflows, 6 automated suites (`32/32` tests), `BUG-P01`–`BUG-P05` unit checks, simulated prod bundle scan (`0` localhost/secrets), `vite build`, `oxlint` (`0` errors), and live E2E work locally.
- **Not Yet Met for Staging/Production:** `BUG-F01` (`6` legacy public PDFs), `firebase deploy --only firestore:rules,storage`, live Render & Vercel HTTPS deployments, Redis/Sentry/SMTP/`SPF`/`DKIM`/`DMARC` provisioning, Blaze Firestore backups + restore drill, Google OAuth, Primary Inbox delivery, and Edge/Firefox regression.
