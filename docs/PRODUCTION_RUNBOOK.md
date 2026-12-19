# PathWise — Production Deployment, Backup & Email Runbook

## 1. Automated Firestore Backups & Staging Restoration
> **Prerequisite:** Firebase Blaze (pay-as-you-go) plan and a private Google Cloud Storage bucket (uniform bucket-level access, public access prevention **enforced**).

### Scheduled Daily Export (Google Cloud)
```bash
# 1. Create a private regional backup bucket (example: asia-south1)
gcloud storage buckets create gs://pathwise-firestore-backups-2026 \
  --project=pathwise-ai-learning-2026 \
  --location=asia-south1 \
  --uniform-bucket-level-access \
  --public-access-prevention

# 2. Schedule daily Firestore exports (retain 30 days via GCS lifecycle rule)
gcloud firestore backups schedules create \
  --database="(default)" \
  --recurrence=daily \
  --retention=30d \
  --project=pathwise-ai-learning-2026
```
Alternatively, trigger `gcloud firestore export gs://pathwise-firestore-backups-2026/$(date +%F)` via Cloud Scheduler / Cloud Run Job.

### Staging Restoration Procedure (Never Overwrite Production Directly)
```bash
# Restore into a SEPARATE staging Firebase/GCP project:
gcloud firestore import gs://pathwise-firestore-backups-2026/<EXPORT_FOLDER> \
  --project=pathwise-staging-project
```
Verify restored document counts in `users`, `subjects`, `study_sessions`, `assessment_results`, `uploaded_materials`, and `notifications` before any cutover.

---

## 2. Transactional Email & DNS Authentication (SPF, DKIM, DMARC)
1. Provision a transactional SMTP relay (e.g., **Brevo**, **Resend**, or **SendGrid**) and set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and `FRONTEND_URL=https://<your-domain>` in production secrets.
2. Add your custom sending domain in the provider dashboard and publish the **exact** DNS records returned by the provider (never invent DKIM keys):
   - **SPF (`TXT` on `@`):** Exact `v=spf1 include:<provider-spf> ~all` value provided by your relay.
   - **DKIM (`TXT` or `CNAME`):** Exact selector and public key returned by your relay.
   - **DMARC (`TXT` on `_dmarc`):** e.g., `v=DMARC1; p=quarantine; rua=mailto:dmarc@<your-domain>` (start with `p=none` while monitoring).
3. Manually verify OTP and reminder emails land in the **Primary Inbox** on Gmail and Outlook.

---

## 3. Firebase Rules & Authorized Domains
```bash
firebase deploy --only firestore:rules,storage --project pathwise-ai-learning-2026
```
In Firebase Console -> Authentication -> Settings -> Authorized domains, add your production frontend domain (e.g., `your-pathwise-domain.com`).

---

## 4. Google OAuth Manual Verification Checklist
1. Open production/local URL in Chrome, Edge, and Firefox (desktop + mobile viewport).
2. Click **Continue with Google** on `/login` and complete Google consent.
3. Verify redirect to `/student/overview`, profile creation/load, page refresh persistence, and **Sign Out**.

---

## 5. Rollback Instructions
- **Code rollback:** `git checkout backup/pre-remediation-2026-12-18` (or redeploy previous tagged release).
- **Frontend rollback:** Promote previous deployment in Vercel/hosting dashboard.
- **Backend rollback:** Redeploy previous Docker image tag.
- **Database rollback:** Import latest verified GCS Firestore export into staging first, validate, then restore affected collections.
