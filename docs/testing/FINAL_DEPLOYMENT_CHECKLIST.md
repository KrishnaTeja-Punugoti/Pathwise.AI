# PathWise — Final 24-Point Deployment Checklist

| No. | Requirement | Status | Evidence | Remaining Action |
|---|---|---|---|---|
| 1 | Migrate all old public PDFs to private storage | **PASS** | `BUG-F01` fixed & verified: `3` active Firestore docs migrated + `3` orphaned PDFs archived to `type="private"`, `AUDIT_TOTAL_PUBLIC=0`, all 6 old unversioned public URLs return `404`, all 3 Firestore docs point to `/raw/private/`, owner signed URL `200`, expired `401`. | Rotate previously pasted service-account key in GCP Console. |
| 2 | Verify signed URL expiration | **PASS** | `POST /api/v1/materials/signed-url` enforces `expires_at`; live test returned `200` (valid) and `401` (expired). | None. |
| 3 | Implement backend rate limiting | **PASS** | SlowAPI wired on `/auth/*`, `/ai/*`, `/materials/*`; `test_05` returned `429` + `Retry-After`; `render.yaml` provisions Redis `keyvalue`. | Verify against live Redis after Render deploy. |
| 4 | Verify production CORS and HTTPS | **FAIL** | `validate_production_config()` implemented (`BUG_P05_PROD_CONFIG_VALIDATOR_OK`), but backend is not deployed over HTTPS with prod `CORS_ORIGINS`. | Set `ENVIRONMENT=production`, `CORS_ORIGINS=https://...` on Render. |
| 5 | Verify Firebase security rules in production | **PASS** | `database/firestore.rules` deployed live to `pathwise-ai-learning-2026` (`Deploy complete!`); live REST checks passed (`LIVE_FIRESTORE_RULES_VERIFIED_OK`: cross-user `403`, role escalation `403`, `>10 MB` `403`, `10 MB` `200`, self-delete `200`). | None *(Firebase Storage is unused; PDFs use Cloudinary)*. |
| 6 | Implement account deletion | **PASS** | Reauth, `DELETE` guard, `/materials/delete-account-assets` (`200`), and live `DELETE /users/{uid}` (`200` after rules deploy; cross-user `403`) all verified. | None. |
| 7 | Implement student data export | **PARTIAL** | `Download JSON` triggered `pathwise-student-data-2026-12-18.json` (`1.5 kB`) in Chromium E2E; sandbox prevented disk schema read. | Inspect downloaded JSON locally in desktop browser. |
| 8 | Configure automated Firestore backups | **FAIL** | Runbook documented in `docs/PRODUCTION_RUNBOOK.md`; no live Blaze schedule enabled. | Enable Blaze plan and schedule `gcloud firestore backups`. |
| 9 | Test Firestore restoration | **BLOCKED** | Blocked on #8 (no backup schedule/export exists yet). | Run `gcloud firestore import` into staging and verify counts. |
| 10 | Configure production transactional email provider | **FAIL** | `email_service.py` fixed for `SMTP_FROM` & port `465` (`BUG-P02`); `backend/.env` still uses `smtp.gmail.com:587`. | Provision Brevo/SendGrid/Resend credentials on Render. |
| 11 | Configure SPF, DKIM and DMARC | **FAIL** | Runbook documented; no custom domain DNS records published. | Publish exact `SPF`, `DKIM`, `DMARC` records from email provider. |
| 12 | Test actual OTP inbox delivery | **MANUAL** | `otp_service.py` now Redis-ready (`BUG-P01`); SMTP `250 OK` verified; Primary Inbox requires human check. | Verify OTP email arrives in Primary Inbox after #10/#11. |
| 13 | Test actual reminder inbox delivery | **MANUAL** | `FRONTEND_URL` & `SMTP_FROM` fixes verified; Primary Inbox requires human check. | Verify reminder email arrives in Primary Inbox after #10/#11. |
| 14 | Test SkillForge end-to-end | **PASS** | Authenticated E2E verified `/student/skillforge` nav, 4 cards, filters, `25%`->`50%` reload persistence, Dark/Light, `390px` `0px` overflow. | None. |
| 15 | Resolve the PDF upload size mismatch | **PASS** | `10 MB` Cloudinary Study Materials and `15 MB` in-memory Gemini chat attachments validated client+server (`413` above limits). | None. |
| 16 | Test Google OAuth manually | **MANUAL** | Configured in `firebase.json` + `authService.js`; requires human Google consent. | Complete manual Google OAuth login/logout checklist. |
| 17 | Run Edge and Firefox regression | **FAIL** | Edge headless smoke check rendered `/login`; Playwright not installed and interactive Edge/Firefox E2E not run. | Run interactive E2E in Edge and Firefox. |
| 18 | Perform accessibility audit | **PARTIAL** | `BUG-F04`–`BUG-F06` fixed & verified; 5 student routes have `<h1>` & logo `alt`; full axe-core/Lighthouse audit not run. | Run axe-core/Lighthouse across all 14 active routes. |
| 19 | Run realistic load testing | **PARTIAL** | `15`-VU `120`-req load test passed `120/120` (`9.88 req/s`, `AVG 1474.0 ms`, `P95 2702.7 ms`, `0.0%` err); staging Locust/k6 test not run. | Run Locust/k6 against deployed staging environment. |
| 20 | Deploy frontend with HTTPS and SPA fallback | **FAIL** | `vercel.json` ready & prod build verified clean; `vercel-plugin` requires sign-in, no live URL yet. | Sign in to Vercel plugin and deploy `dist/`. |
| 21 | Deploy FastAPI backend with production ASGI workers | **FAIL** | `backend/Dockerfile` (`${WEB_CONCURRENCY:-4}`), `backend/.dockerignore`, `requirements.txt` (`BUG-P03`), and `render.yaml` ready; not yet deployed. | Connect repo to Render Blueprint and deploy. |
| 22 | Configure production environment variables | **FAIL** | `backend/.env.example`, `.env.example`, and `render.yaml` complete; live hosting secrets not provisioned. | Populate all `sync: false` secrets on Render and Vercel. |
| 23 | Configure structured logs and error monitoring | **PARTIAL** | JSON logging, `X-Request-ID`, `sentry-sdk` installed (`BUG-P03`), startup config validator active; `SENTRY_DSN` not provisioned. | Add live `SENTRY_DSN` in Render env vars. |
| 24 | Verify frontend production API URL | **PARTIAL** | `apiClient.js` fixed (`BUG-P04`) and simulated prod build verified (`PROD_BUNDLE_CLEAN_OK`, `PROD_API_URL_INJECTED_OK`); live URL not yet deployed. | Set real Render HTTPS `VITE_API_BASE_URL` on Vercel & smoke test. |

---

## Summary Counts
- **Total PASS:** `7` (`#1`, `#2`, `#3`, `#5`, `#6`, `#14`, `#15`)
- **Total PARTIAL:** `5` (`#7`, `#18`, `#19`, `#23`, `#24`)
- **Total FAIL:** `8` (`#4`, `#8`, `#10`, `#11`, `#17`, `#20`, `#21`, `#22`)
- **Total MANUAL:** `3` (`#12`, `#13`, `#16`)
- **Total BLOCKED:** `1` (`#9`)
- **Total Requirements:** `24`
