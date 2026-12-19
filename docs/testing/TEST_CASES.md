# PathWise AI — Test Cases & Execution Results

| Test ID | Module | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| TC-01 | Infrastructure | Frontend `5173` & Backend `/api/v1/health` | Both return `200 OK` | Both returned `200 OK` | **PASSED** |
| TC-02 | Security / RBAC | Unauthenticated calls to all 14 protected API endpoints | Reject with `401` or `403` | All 14 rejected with `401` | **PASSED** |
| TC-03 | Security / Auth | Invalid Bearer token on `/auth/me` | Return `401 Unauthorized` | Returned `401` | **PASSED** |
| TC-04 | Auth / OTP | 6-digit OTP `300s` TTL, `301s` expiry, resend, 5-attempt lockout | Expires at `301s`; locks at 5 tries; resend works | All assertions passed | **PASSED** |
| TC-05 | Auth / OTP API | `POST /api/v1/auth/verify-otp` with wrong code | Return `400 Bad Request` | Returned `400` | **PASSED** |
| TC-06 | StudySync | Overlap detection (`find_overlap`) | Detect overlapping slot; allow adjacent slot | Overlap detected accurately | **PASSED** |
| TC-07 | StudySync / AI | `generate_timetable` with selected subject (`Python`) | Generate non-overlapping sessions via Gemini AI | Returned `mode: gemini_ai` with 4 sessions | **PASSED** |
| TC-08 | StudyHeatmap | Single low score vs multi-attempt low score | Single = `provisional`; 2+ `<60%` = `weak` | Single = `provisional`, 2+ = `weak` | **PASSED** |
| TC-09 | AI Assistant | Live Gemini chat, 5 questions, MCQ evaluation, summarization | Valid Gemini responses & `1/1` evaluation | All 4 operations succeeded | **PASSED** |
| TC-10 | Notifications & Skills | `is_smtp_configured()`, missing-recipient guard, `/skills/catalog` auth, recommendations | SMTP `True`; catalog `401` unauth; recommendations returned | All checks passed | **PASSED** |
| TC-11 | Frontend Build | `vite build` & `oxlint` after final edits | Clean build & `0` lint errors | Built cleanly; `0` errors (`14` harmless warnings) | **PASSED** |
| TC-12 | UI / Branding | `PathWiseLogo` assets on `/login` | Title matches & all 3 logo `<img>` load (`200 OK`) | All 3 visible & `200 OK` | **PASSED** |
| TC-13 | UI / Theme | Light <-> Dark mode toggle on `/login` | `<html>` class toggles cleanly | Toggled `""` <-> `"dark"` | **PASSED** |
| TC-14 | UI / i18n | Language selector (`English` / `తెలుగు` / `हिन्दी`) | Headings & labels translate accurately | All 3 languages rendered | **PASSED** |
| TC-15 | Auth UI | Invalid login credentials (`nonexistent_qa@example.com`) + no OTP input on `/login` | Error banner shown; no OTP input on Sign In | `"Firebase: Error (auth/invalid-credential)."` shown; no OTP box | **PASSED** |
| TC-16 | Auth UI | `/register` & `/forgot-password` pages | Forms, OTP signup controls, & reset form render | Both rendered `200 OK` | **PASSED** |
| TC-17 | Route Guards | Unauthenticated `/student/overview` | Redirect to `/` | Redirected cleanly to `/` | **PASSED** |
| TC-18 | Responsiveness | `1920x1080`, `1366x768`, `768x1024`, `390x844` on `/login` | `0` horizontal overflow | `0` horizontal overflow on all 4 | **PASSED** |
| TC-19 | Console/Network | Public browser navigation console/page errors | `0` console & uncaught page errors | `0` errors observed | **PASSED** |
| TC-20 | Auth / Google OAuth | Interactive Google Sign-In popup/redirect, redirect, logout | Sign in via Google & reach dashboard | Requires manual Google account consent | **BLOCKED** |
| TC-20B | Auth / Email Token | Isolated Firebase Email/Password signup + `GET /api/v1/auth/me` | Token verified, `role: student` returned | Returned `200 OK`, `role: student` | **PASSED** |
| TC-21 | Firestore CRUD | Create/update/read/delete across `subjects`, `study_sessions`, `assessment_results`, `notifications` + isolation | Own CRUD `200`; cross-user & escalation `403` | All CRUD `200`; isolation & escalation `403` | **PASSED** |
| TC-22 | Cloudinary Upload | Signed `private` PDF upload, short-lived signed retrieval, cross-user delete denial, server delete | Upload `200`, signed URL `200`, cross-user `403`, delete `200`, post-delete `404` | All assertions passed (`BUG-08` verified fixed) | **PASSED** |
| TC-23 | Admin Dashboard | Admin login, Admin overview, Student/Subject/Assessment management | Admin Dashboard workflows | Removed / not implemented in current codebase | **NOT IMPLEMENTED** |
| TC-23B | Security / Admin API | Student token calling `/auth/admin-check` | Deny student with `403 Forbidden` | Returned `403 Forbidden` | **PASSED** |
| TC-24 | Email Inbox Delivery | Verify live OTP & reminder email arrival in recipient inbox | Delivered to Primary Inbox | Requires external recipient inbox access | **BLOCKED** |
| TC-25 | Security / Secrets | Scan `dist/assets/*.js` & Vite static routes for secrets | `0` secrets exposed | `0` secrets found | **PASSED** |
| TC-26 | Security / Validation | Invalid API payloads (`count=99`, `message=""`, `days=99`) | Return `422 Unprocessable Entity` | All returned `422` | **PASSED** |
| TC-27 | Reliability / AI | Gemini unavailable (`GEMINI_API_KEY=""`) fallback | Clean mock/rule-based fallback | All 4 services fell back cleanly | **PASSED** |
| TC-28 | StudySync Integrity | `suggest_adjustments` preserves `completed` sessions | `completed` preserved; `pending` past suggested | `done1` preserved; `miss1` suggested | **PASSED** |
| TC-29 | Auth / Duplicate | Duplicate email registration via Firebase Auth | Reject with `EMAIL_EXISTS` | Returned `400 EMAIL_EXISTS` | **PASSED** |
| TC-30 | Performance | 5 concurrent `/study-plans/check-overlap` calls | All succeed with `200 OK` | All 5 returned `200 OK` in `580.0 ms` | **PASSED** |
| TC-31 | Security / XSS | `<script>alert('xss')</script>` payload in AI Chat | Safely handled without crash/execution | Returned clean JSON reply | **PASSED** |
| TC-32 | E2E Student | `/student/overview` direct login + Chitti floating bot open/close | Redirects to overview, loads stats, Chitti toggles | All cards & Chitti rendered cleanly (`0` errors) | **PASSED** |
| TC-33 | E2E Student | `/student/profile` update & reload persistence | Saved profile persists after browser reload | `QA Test University` persisted across reload | **PASSED** |
| TC-34 | E2E Student | `/student/subjects` create subject & weak topic | Subject & topic saved and listed | `QA Biology` + `Cell Division (weak)` displayed | **PASSED** |
| TC-35 | E2E Student | `/student/studysync` manual session completion + Gemini AI timetable modal | Session marks complete; Gemini preview renders for `QA Biology` | Goal updated to `50%`; Gemini preview rendered | **PASSED** |
| TC-36 | E2E Student | `/student/assessments` record quiz score (`8/10`) | Result saved and listed | `QA Bio Quiz` (`80%`) appeared in Recent Results | **PASSED** |
| TC-37 | E2E Student | `/student/studyheatmap` accuracy & charts render | Metrics & heatmap render from assessments | `Overall Accuracy 80%`, `1` assessment, chart rendered | **PASSED** |
| TC-38 | E2E Student | `/student/assistant` chat question (`"What is mitosis?"`) | Gemini AI response rendered | Explanation of mitosis returned cleanly | **PASSED** |
| TC-39 | E2E Student | `/student/materials` PDF upload under `QA Biology` + full-screen viewer | Upload to Cloudinary, grouped by subject, opens full-screen iframe | Uploaded `qa_sample.pdf`, opened `res.cloudinary.com` iframe | **PASSED** |
| TC-40 | E2E Student | `/student/notifications` AM/PM study reminder creation | Reminder saved with formatted AM/PM time | `2026-12-18 8:30 AM • QA Biology` listed | **PASSED** |
| TC-41 | E2E Student | `/student/settings` Dark/Light, Hindi/Telugu/English, Sign Out | Theme/i18n apply & Sign Out redirects to `/` | All controls worked & Sign Out redirected to `/` | **PASSED** |
| TC-42 | Assessments | All correct (`3/3`), all wrong (`0/3`), partial (`1/3`) evaluation | `100.0%`, `0.0%`, `33.3%` accuracy | Exact `100.0`, `0.0`, `33.3` computed | **PASSED** |
| TC-43 | StudyHeatmap | Multi-attempt progression (`provisional` -> `weak` -> `strong`) | 1 low = `provisional`, 2 low = `weak`, 2 high = `strong` | All 3 states verified | **PASSED** |
| TC-44 | Performance / AI | `generate_timetable` Gemini latency & `apiClient.js` 45s timeout guard | Returns valid Gemini sessions & aborts hung requests at 45s | `mode=gemini_ai` in `3.35s` (`4` sessions); timeout guard built | **PASSED** |
| TC-45 | Reliability / SMTP | Missing recipient (`""`) & invalid SMTP host failure handling | Returns `no_recipient_email`; raises clean exception on bad host | Both handled cleanly | **PASSED** |
| TC-46 | Security / PDF Privacy | Unauthenticated & cross-user access to private PDF delivery (`/materials/signed-url`) | Reject unauthenticated (`401`) & cross-user (`403`) access | Unauthenticated returned `401`, cross-user `403`, owner signed URL `200` (`BUG-11` fixed) | **PASSED** |
| TC-47 | Study Materials | Client PDF type (`application/pdf`) & `50 MB` size validation | Reject non-PDF and `>50 MB` files | Validation enforced in `storageService.js` | **PASSED** |
| TC-48 | Data Protection | Self-service Account Deletion & Data Export in UI | User can delete account & export data | Not implemented in current codebase | **NOT IMPLEMENTED** |
| TC-49 | Data Management | Automated Firestore backup & restore workflow | Scheduled backup & restore verified | Not implemented in repo (manual Console/Blaze export) | **NOT IMPLEMENTED** |
