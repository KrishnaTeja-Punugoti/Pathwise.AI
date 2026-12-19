# PathWise AI — Complete Application & Regression Testing Report

**Latest Full Regression Run:** 2026-12-18  
**Environment:** Windows, Vite + React 19 (`http://localhost:5173`), Python 3.13 + FastAPI (`http://127.0.0.1:8002`), Firebase (`pathwise-ai-learning-2026`), Cloudinary (`z8jnxf3b`), Gemini API (`gemini-3.5-flash-lite`), Gmail SMTP (`smtp.gmail.com:587`)

---

## 1. Current Project Discovery Inventory
- **Frontend Pages (16 files; 13 active routes in `App.jsx` + 2 unrouted legacy files `FoundationPage.jsx`, `LearningProgressPage.jsx`):**
  - **Auth (3):** `LoginPage.jsx` (direct Email/Password + Google Sign-In with `signInWithRedirect` fallback, no OTP on Sign In), `RegisterPage.jsx` (5-min Email OTP + Google Sign-In), `ForgotPasswordPage.jsx` (Firebase password reset email).
  - **Student (10 active):** `StudentOverviewPage.jsx`, `StudentProfilePage.jsx`, `SubjectsPage.jsx`, `StudySyncPage.jsx` (Manual + Gemini AI Timetable + Subject filter), `StudyHeatmapPage.jsx`, `AiAssistantPage.jsx`, `AssessmentsPage.jsx`, `SkillForgePage.jsx`, `StudyMaterialsPage.jsx` (Cloudinary PDF upload, subject grouping/filter, full-screen viewer), `NotificationsPage.jsx` (AM/PM email reminders), `SettingsPage.jsx`.
  - **Common Components (8) & Layout (1):** `PathWiseLogo.jsx`, `BrandLogo.jsx`, `ProtectedRoute.jsx`, `RoleRoute.jsx`, `FloatingAiChatbot.jsx`, `ChittiFloatingBot.jsx`, `ChittiAnimations.jsx`, `ChittiSpeechBubble.jsx`, `StudentLayout.jsx`.
  - **Admin Dashboard:** Removed per user request; listed under **Future Development Requirements**.
- **Backend API (`PathWise AI API`, 21 endpoints on `http://127.0.0.1:8002`):**
  - `/`, `/api/v1/health`, `/api/v1/auth/send-otp`, `/api/v1/auth/verify-otp`, `/api/v1/auth/me`, `/api/v1/auth/admin-check`, `/api/v1/study-plans/check-overlap`, `/api/v1/study-plans/generate`, `/api/v1/study-plans/adjustments`, `/api/v1/analytics/studyheatmap`, `/api/v1/ai/chat`, `/api/v1/ai/chat-with-file`, `/api/v1/ai/summarize`, `/api/v1/ai/questions`, `/api/v1/ai/evaluate`, `/api/v1/skills/catalog`, `/api/v1/skills/recommend`, `/api/v1/materials/sign-upload`, `/api/v1/materials/signed-url`, `/api/v1/materials/delete`, `/api/v1/notifications/schedule-email`.

---

## 2. Latest Regression & Integration Results
- **Backend, DB, AI, Security & Performance Suites (`127.0.0.1:8002`, `task-1759` + `task-1779`):**
  - `test_pdf_privacy_and_delete.py`: **PASSED** (`BUG08_AND_BUG11_VERIFIED_OK unauth: 401 after_del: 404`)
  - `test_backend_suite.py`: **10 / 10 PASSED** (`15.413s`)
  - `test_deep_qa.py`: **7 / 7 PASSED** (`6.684s`, including `200 OK` on `/api/v1/materials/delete`)
  - `test_final_qa.py`: **5 / 5 PASSED** (`14.502s`)
  - `test_validation_gaps.py`: **4 / 4 PASSED** (`10.815s`)
- **Frontend Build & Static Analysis:** `vite build` **PASSED** (`958ms`); `oxlint` **PASSED** (`0` errors, `14` harmless React Compiler / Fast-Refresh warnings).
- **Live Browser Regression (Public Routes, `8f705c91-4886-4b82-8628-73426ae5d74b`):** **8 / 8 PASSED** on `http://localhost:5173` across `1920×1080`, `1366×768`, `768×1024`, and `390×844` with `0` console/page errors and `0` horizontal overflow.
- **Live Authenticated Student E2E (All 10 Student Routes, `3f952084-f7e2-42f6-b341-a2fffb423eeb`):** **10 / 10 PASSED** using an isolated temporary student account (subsequently cleaned up: `6` Firestore docs + user deleted) with `0` console errors and `0` failed HTTP requests (`>= 400`).
  - Covered `/student/overview` (+ Chitti floating bot), `/student/profile` (save + reload persistence), `/student/subjects`, `/student/studysync` (manual session completion + Gemini AI timetable preview by subject), `/student/assessments`, `/student/studyheatmap`, `/student/assistant`, `/student/materials` (Cloudinary PDF upload under `QA Biology` + full-screen PDF viewer modal), `/student/notifications` (AM/PM reminder creation), and `/student/settings` (Dark/Light toggle, Hindi/Telugu/English switch, Sign Out).
  - Fixed `BUG-10` discovered during `/student/materials` E2E: `uploadStudyMaterialPdf()` in `storageService.js` omitted `subjectId` and `subjectName` from its return object, causing a brief `"General"` flash before `loadAll()` refreshed.
- **Performance & Reliability (Measured):**
  - `5` concurrent `/api/v1/study-plans/check-overlap` requests completed in **`580.0 ms`** (`200 OK`).
  - `generate_timetable` via Gemini AI (`gemini-3.5-flash-lite`) completed in **`3.35 s`** (`4` sessions), compared to `> 25 s` observed on a cold E2E request.
  - Added a `45,000 ms` `AbortController` timeout guard in `src/services/apiClient.js` (`apiRequest`) so stalled requests fail cleanly with `"Request timed out. Please try again."`.
- **Assessment & Analytics Edge Cases:** Verified `evaluate_practice_answers` (`100%` all-correct, `0%` all-incorrect, `33.3%` partial `1/3`) and `compute_study_heatmap` progression (`provisional` -> `weak` -> `strong`).
- **Lint Warnings Classification (14 Warnings, 0 Errors):**
  - `4` `react(only-export-components)` (`ChittiSpeechBubble.jsx`, `ThemeContext.jsx`, `AuthContext.jsx`, `LanguageContext.jsx`): Harmless Vite Fast Refresh hints.
  - `9` `react(set-state-in-effect)` (page mount async loaders): Harmless async fetch effects.
  - `1` `react(preserve-manual-memoization)` (`SkillForgePage.jsx`): Harmless React Compiler dependency hint.
- **Private PDF Delivery & Deletion (`BUG-08` & `BUG-11` Fixed):** New PDFs upload with `type="private"` via `/api/v1/materials/sign-upload`, are viewed via short-lived `private_download_url` issued by `POST /api/v1/materials/signed-url` (after Firebase ID token + `pathwise/{uid}/` ownership verification), and delete cleanly via `/api/v1/materials/delete` (`200 {"result":"ok"}`, `404` after deletion). Legacy `raw/upload` PDFs uploaded before this fix remain public until deleted or re-uploaded.

---

## 3. Security & Reliability Findings
- All 14 protected backend endpoints reject unauthenticated requests (`401`); invalid Bearer tokens return `401`; valid student Firebase ID tokens pass with `clock_skew_in_seconds=10` (`200 OK`) and are denied (`403 Forbidden`) on `/api/v1/auth/admin-check`.
- `firestore.rules` enforces student-to-student isolation (`403 PERMISSION_DENIED` on cross-user reads) and blocks client-side `role: "admin"` escalation (`403 PERMISSION_DENIED`).
- Zero secrets (`GEMINI_API_KEY`, `CLOUDINARY_API_SECRET`, `SMTP_PASS`) appear in `dist/assets/*.js` or Vite static routes.
- Gemini unavailable fallback (`GEMINI_API_KEY=""`) returns clean mock/rule-based responses across Chat, Questions, Summarize, and StudySync without crashing.

---

## 4. Production Deployment Checklist
| Area | Status / Gap |
|---|---|
| **Frontend** | Production `vite build` verified (`0` lint errors); `.env` / `.env.local` free of private secrets; requires HTTPS hosting (e.g., Vercel) + SPA rewrite fallback + production `VITE_API_BASE_URL`. |
| **Backend** | FastAPI health & `422` validation verified; requires production ASGI workers, HTTPS, restricted production `CORS_ORIGINS`, **rate limiting** (not yet implemented), and structured production logging. |
| **Firebase** | `firestore.rules` enforces user isolation & blocks role escalation; requires production authorized domain registration and **automated Firestore backup/restore** (Blaze plan / `gcloud`). |
| **Cloudinary** | Signed `type="private"` uploads (`<=50 MB` client / `10 MB` free-plan raw cap), short-lived `private_download_url` delivery via `/api/v1/materials/signed-url`, and authenticated deletion (`BUG-08` & `BUG-11`) all verified. Legacy `raw/upload` PDFs require cleanup/re-upload. |
| **Gemini AI** | `GEMINI_API_KEY` protected on backend; `45s` `AbortController` timeout + mock/rule-based fallback verified; quota/rate limits managed per Google AI project. |
| **Email (SMTP)** | Gmail SMTP works for dev; production requires verified custom domain with **SPF, DKIM, DMARC** (e.g., Brevo) and bounce monitoring. |
| **Legal & Compliance** | **Not Implemented:** Privacy Policy, Terms of Service, self-service Account Deletion, and Data Export. |

---

## 5. Future Development Requirements (Not Implemented)
- **Admin Dashboard Module:** Admin login, admin overview, student management, assessment management, subject management, AI usage monitoring, application health monitoring.
- **Additional Future Improvements:** Account deletion/data export, Firestore backup/recovery automation, WCAG accessibility audit, cross-browser matrix (Edge, Firefox), production rate limiting & monitoring, privacy policy & terms of service.

---

## 6. Final Readiness Assessment
- **Controlled Beta Testing (Student Application):** **READY (BETA READY).** All implemented student modules, authentication flows, Firestore security rules, Gemini AI features, and responsive layouts passed regression testing.
- **Full Production Deployment:** **NOT READY** until transactional SMTP with SPF/DKIM/DMARC, backend rate limiting, automated Firestore backup/restore, and legal/account-deletion compliance are completed.
