# PathWise AI — Application Testing Report

**Latest QA Run:** 2026-12-18  
**Environment:** Windows, Vite + React 19 (`http://localhost:5173`), Python 3.13 + FastAPI (`http://127.0.0.1:8001`), Firebase (`pathwise-ai-learning-2026`), Cloudinary (`z8jnxf3b`), Gemini API (`gemini-3.5-flash-lite`)

---

## 1. Project Overview & Existing Architecture
PathWise is an AI-powered personalized learning platform for students built with React, Tailwind CSS, Firebase Authentication, Cloud Firestore, Cloudinary (PDF storage), Python FastAPI, and Gemini AI (`gemini-3.5-flash-lite`).

- **Implemented Student Modules:** Authentication (Email/Password + 5-min OTP, Google Sign-In, Forgot Password), Student Overview & Profile, Subjects & Topics, StudySync (Manual + Gemini AI Timetable), StudyHeatmap (Multi-assessment analytics), AI Learning Assistant + Chitti 3D Chatbot, SkillForge (catalog/roadmaps), Study Materials (Cloudinary PDF upload, subject grouping, full-screen viewer), Notifications (AM/PM email reminders).
- **Implemented Admin Portal:** AdminLayout (`AdminOverviewPage`, `AdminStudentsPage`, `AdminSubjectsPage`, `AdminResourcePage` for materials, questions, analytics, and settings), protected by `RoleRoute` (`allowedRole="admin"`) on the frontend, `firestore.rules` (`isAdmin()`), and `require_admin` on FastAPI. Live Admin E2E login is **BLOCKED** pending dedicated admin test credentials, and `AdminOverviewPage` shows `'Admin SDK JSON needed'` until `GOOGLE_APPLICATION_CREDENTIALS` is configured in `backend/.env` (`BUG-09`).

---

## 2. QA History Summary
1. **Initial QA Run:** 24 cases (`19` Passed, `0` Failed, `5` Blocked). Fixed `BUG-01` (port `8000` collision -> moved backend to `8001`), `BUG-02` (StudySync Gemini AI + Subject selector), `BUG-03` (SMTP config), `BUG-04` (AM/PM reminder picker), `BUG-05` (subject-grouped PDFs), `BUG-06` (Auth UI + `PathWiseLogo`).
2. **Deep Security & Pending QA Run:** Fixed `BUG-07` (`verify_firebase_token` 3-second clock skew `401` -> added `clock_skew_in_seconds=10`). Verified Firestore isolation & role-escalation prevention, secret-free frontend bundle, API `422` validation, and Gemini fallback behavior.
3. **Final Comprehensive QA Run (Current):**
   - Verified `BUG-08` root cause via live Cloudinary `/ping`: **`401 {"error":{"message":"api_secret mismatch"}}`** for `CLOUDINARY_API_SECRET` in `backend/.env` against cloud `z8jnxf3b`.
   - Fixed silent `catch {}` in `src/firebase/storageService.js` (`deleteStudyMaterial`) and `src/pages/student/StudyMaterialsPage.jsx` so `401`/`403` rejects before touching Firestore and `502`/`503` surfaces an explicit warning instead of silently failing.
   - Executed expanded Firestore CRUD across `subjects`, `study_sessions`, `assessment_results`, and `notifications` (`200 OK` create/update/read/delete + cleanup), live Cloudinary PDF retrieval (`200 OK`, `%PDF-1.4`), duplicate registration (`400 EMAIL_EXISTS`), concurrent API requests (`5` calls in `814.5 ms`), and XSS payload resilience.
   - Confirmed **zero student-facing features depend on Firebase Admin SDK** (`BUG-09` affects Admin Overview live counts and backend Firestore role lookup).

---

## 3. Security Findings
- **Student-to-Student Isolation:** Direct Firestore read of `users/{other_uid}` rejected (`403 PERMISSION_DENIED`); cross-user `/api/v1/materials/delete` rejected (`403 Forbidden`).
- **Role Escalation Prevention:** Direct Firestore write setting `role: "admin"` in `users/{uid}` rejected (`403 PERMISSION_DENIED`); student ID token calling `/api/v1/auth/admin-check` and `/api/v1/admin/overview` rejected (`403 Forbidden`).
- **Token & Input Validation:** Unauthenticated endpoints return `401`/`403`; malformed tokens return `401`; invalid request payloads return `422`; zero secrets (`GEMINI_API_KEY`, `CLOUDINARY_API_SECRET`, `SMTP_PASS`) appear in `dist/assets/*.js` or Vite static routes.

---

## 4. Future Improvements
- Account deletion and data export, Firestore backup & recovery automation, WCAG accessibility audit, cross-browser matrix (Edge, Firefox), production monitoring, and privacy policy / terms of service pages.

---

## 5. Readiness Assessment
- **Controlled Beta Testing (Student Portal):** **READY.** All core student workflows, Auth/OTP, Gemini AI, StudySync, StudyHeatmap, Firestore security rules, and responsive layouts are verified.
- **Full Production Deployment:** **NOT YET READY** until `CLOUDINARY_API_SECRET` (`BUG-08`) is updated in `backend/.env` so server-side PDF deletion succeeds, transactional SMTP (e.g., Brevo) is configured for guaranteed Primary Inbox delivery, and future production/admin requirements are completed.
