# PathWise — System Architecture

PathWise is an AI-powered personalized learning platform organized into three primary layers: **`frontend/`** (React 19 + Vite + Tailwind CSS), **`backend/`** (Python 3.13 + FastAPI), and **`database/`** (Firebase Firestore rules & indexes).

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    User["Student Browser (Desktop / Mobile)"]
    FE["Frontend: React 19 + Vite + Tailwind (frontend/)"]
    Auth["Firebase Authentication (Email/Password + Google OAuth)"]
    FS["Cloud Firestore (database/firestore.rules)"]
    BE["Backend: FastAPI REST API (backend/)"]
    Redis["Redis (Shared Rate Limit + Multi-Worker OTP)"]
    Gemini["Google Gemini API (gemini-3.5-flash-lite)"]
    Cloud["Cloudinary Raw Storage (type=private)"]
    SMTP["SMTP / Transactional Email Relay (OTP & Reminders)"]
    Sentry["Sentry Error Monitoring (Optional via SENTRY_DSN)"]

    User --> FE
    FE --> Auth
    FE --> FS
    FE -->|"HTTPS + Bearer Firebase ID Token"| BE
    BE --> Auth
    BE --> FS
    BE --> Redis
    BE --> Gemini
    BE --> Cloud
    BE --> SMTP
    BE --> Sentry
```

---

## 2. Directory Structure

```text
PathWise/
├── frontend/                   # React 19 + Vite SPA (Vercel rootDir: frontend)
│   ├── src/
│   │   ├── App.jsx             # Router & auth/role route guards
│   │   ├── layouts/
│   │   │   └── StudentLayout.jsx
│   │   ├── pages/
│   │   │   ├── auth/           # LoginPage, RegisterPage, ForgotPasswordPage
│   │   │   └── student/        # Overview, Profile, Subjects, StudySync, StudyHeatmap,
│   │   │                       # AiAssistant, Assessments, StudyMaterials, Notifications, Settings
│   │   ├── components/common/  # PathWiseLogo, ProtectedRoute, RoleRoute, Chitti chatbot
│   │   ├── context/            # AuthContext, ThemeContext, LanguageContext
│   │   ├── firebase/           # firebase.js, authService.js, firestoreService.js, storageService.js
│   │   ├── services/           # apiClient.js (timeout + Bearer token + prod URL guard)
│   │   └── locales/            # en.json, te.json, hi.json
│   ├── public/assets/          # Official PathWise logo & icon
│   ├── vercel.json             # SPA fallback rewrites & security headers
│   └── vite.config.js
├── backend/                    # Python 3.13 + FastAPI API (Render rootDir: backend)
│   ├── app/
│   │   ├── main.py             # FastAPI app, CORS, SlowAPI, JSON logging, X-Request-ID, Sentry
│   │   ├── core/               # config.py, firebase_admin.py, security.py, rate_limit.py
│   │   ├── routers/            # health, auth, studysync, analytics, ai_assistant,
│   │   │                       # materials, notifications, skillforge (legacy API retained)
│   │   ├── schemas/            # Pydantic request/response models
│   │   └── services/           # ai_service, studysync_service, analytics_service,
│   │                           # otp_service, email_service, skillforge_service
│   ├── scripts/
│   │   └── migrate_public_pdfs.py
│   ├── Dockerfile              # Multi-worker Uvicorn container
│   ├── .dockerignore
│   └── requirements.txt
├── database/                   # Firebase security rules & indexes
│   ├── firestore.rules         # Deployed owner-scoped rules (10 MB cap + self-delete)
│   ├── firestore.indexes.json
│   ├── storage.rules           # Kept for reference (PDFs use Cloudinary)
│   └── README.md
├── docs/                       # Architecture, Production Runbook, QA reports
├── firebase.json               # Firebase CLI config (points to database/*)
├── .firebaserc                 # Firebase project alias (pathwise-ai-learning-2026)
└── render.yaml                 # Render Blueprint (Docker API + managed Redis)
```

---

## 3. Active Frontend Routes

| Route | Access | Purpose |
|---|---|---|
| `/`, `/login` | Public | Email/Password & Google Sign-In, Light/Dark & i18n toggles |
| `/register` | Public | 5-minute Email OTP registration & Google Sign-In |
| `/forgot-password` | Public | Firebase password reset email + Theme/Language header |
| `/student/overview` | Student | Dashboard summary & floating **Chitti** AI companion |
| `/student/profile` | Student | Student profile & study target persistence |
| `/student/subjects` | Student | Subject & topic CRUD with mastery tagging |
| `/student/studysync` | Student | Manual study planner, overlap check & Gemini AI timetable |
| `/student/studyheatmap` | Student | Topic heatmap, subject accuracy & improvement charts |
| `/student/assistant` | Student | Gemini Q&A, PDF/image chat (`15 MB`), English MCQ generation & eval |
| `/student/assessments` | Student | Quiz/exam tracking, full per-question review & timestamps |
| `/student/materials` | Student | Private Cloudinary PDF upload (`10 MB`), subject grouping & full-screen viewer |
| `/student/notifications` | Student | In-app & `AM/PM` scheduled email study reminders |
| `/student/settings` | Student | Appearance, Language, Password Reset, Data Export (`JSON`) & Account Deletion |

*(Admin Dashboard and SkillForge UI are intentionally excluded from the active frontend routes.)*

---

## 4. Private PDF Upload & Viewing Flow

```mermaid
sequenceDiagram
    participant U as Student Browser
    participant BE as FastAPI (/api/v1/materials)
    participant CL as Cloudinary (type=private)
    participant FS as Firestore (uploaded_materials)

    U->>BE: POST /sign-upload (Bearer token, subjectId, fileSizeBytes <= 10 MB)
    BE-->>U: Short-lived upload signature (folder: pathwise/{uid}/{subject})
    U->>CL: Signed raw upload (type="private")
    CL-->>U: public_id
    U->>FS: Save metadata (unsigned /raw/private/ ref, sizeBytes <= 10 MB)

    Note over U,CL: Viewing a PDF
    U->>BE: POST /signed-url (Bearer token, publicId)
    BE->>BE: Verify Firebase ID token & pathwise/{uid}/ ownership
    BE-->>U: Short-lived private_download_url (default 300s TTL)
    U->>CL: GET signed URL -> 200 OK (401 when expired)

    Note over U,CL: Deleting a PDF
    U->>BE: POST /delete (Bearer token, publicId)
    BE->>CL: raw/destroy (type="private", invalidate=true)
    CL-->>BE: 200 OK (CDN cache purged)
    U->>FS: Delete uploaded_materials document
```

---

## 5. Backend API Overview (`backend/app/routers/`)

- **Health & Root:** `GET /`, `GET /api/v1/health`
- **Auth & OTP:** `POST /api/v1/auth/send-otp` (`5/min`), `POST /api/v1/auth/verify-otp` (`10/min`), `GET /api/v1/auth/me`, `GET /api/v1/auth/admin-check` (`403` for students)
- **StudySync:** `POST /api/v1/study-plans/check-overlap`, `POST /api/v1/study-plans/generate`, `POST /api/v1/study-plans/adjustments`
- **Analytics:** `POST /api/v1/analytics/studyheatmap` (multi-attempt `provisional` -> `weak`/`strong` progression)
- **AI Assistant (`30/min`):** `POST /api/v1/ai/chat`, `POST /api/v1/ai/chat-with-file` (`15 MB` in-memory Gemini attachment), `POST /api/v1/ai/summarize`, `POST /api/v1/ai/questions` (strict language enforcement), `POST /api/v1/ai/evaluate`
- **Study Materials (`20/min`):** `POST /api/v1/materials/sign-upload` (`10 MB`), `POST /api/v1/materials/signed-url`, `POST /api/v1/materials/delete` (`invalidate=true`), `POST /api/v1/materials/delete-account-assets` (`5/min`)
- **Notifications:** `POST /api/v1/notifications/schedule-email`

---

## 6. Database Schema (`Cloud Firestore`)

All student-owned collections enforce `request.auth.uid == resource.data.userId` in [firestore.rules](../database/firestore.rules):
- `users/{uid}` — Profile, role (`student`), preferences (self-delete allowed; role escalation blocked)
- `subjects` — Subjects and topics
- `study_sessions` — Daily/weekly scheduled & completed sessions
- `study_plans` — Generated/saved timetable plans
- `assessment_results` — Scores, accuracy, timestamps, per-question details
- `uploaded_materials` — Private Cloudinary PDF metadata (`sizeBytes <= 10485760`)
- `notifications` — In-app & email reminder records
- `skill_progress` — Retained for data export & account-deletion cleanup

---

## 7. Security & Production Hardening Controls

- **Authentication:** Cryptographic Firebase ID token verification (Admin SDK or Google public certs with `10s` clock-skew tolerance).
- **Authorization:** Owner-scoped Firestore rules (deployed live to `pathwise-ai-learning-2026`), owner-prefix checks (`pathwise/{uid}/`) on all Cloudinary signed-URL & deletion endpoints, and student denial (`403`) on admin endpoints.
- **Abuse Protection:** SlowAPI per-route rate limiting (`429` + `Retry-After`), trusted-proxy IP resolution (`TRUSTED_PROXY_IPS`), and shared Redis storage for both rate limits and 5-minute OTPs (`secrets.compare_digest`).
- **Observability:** Structured JSON request logs, `X-Request-ID` correlation headers, startup production configuration validation (`validate_production_config()`), and optional Sentry integration (`SENTRY_DSN`).
- **Data Privacy:** All student PDFs stored privately (`type="private"`) with CDN invalidation on delete, **Download My Data (JSON)** export, and reauthenticated **Delete Account** cascade cleanup.
- **Build Safety:** Production frontend builds omit localhost API fallbacks (`VITE_API_BASE_URL` required) and contain zero server secrets.

---

## 8. Deployment Topology

- **Frontend:** Vercel (`Root Directory: frontend`, `vercel.json` SPA rewrites & headers, HTTPS).
- **Backend + Redis:** Render Blueprint (`render.yaml`, Docker `backend/Dockerfile` with `${WEB_CONCURRENCY:-4}` workers & dynamic `$PORT`, managed Redis `keyvalue`).
- **Database & Auth:** Firebase (`pathwise-ai-learning-2026`; live `database/firestore.rules`).
- **Files & AI:** Cloudinary (`type="private"`) & Google Gemini API (`gemini-3.5-flash-lite`).
- **Email:** Transactional SMTP relay (`SMTP_FROM`, port `587` STARTTLS or `465` SSL, `FRONTEND_URL` HTTPS enforcement).
- See [PRODUCTION_RUNBOOK.md](./PRODUCTION_RUNBOOK.md) for deployment, DNS (`SPF`/`DKIM`/`DMARC`), backups, and rollback procedures.
