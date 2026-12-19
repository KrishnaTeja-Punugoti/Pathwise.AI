# PathWise — Tomorrow Morning Review & Demo Checklist

**Purpose:** Step-by-step live walkthrough for reviewing all major PathWise features locally using a dedicated demo/test student account (never expose real student records or `.env` secrets during the demo).

---

## 1. Startup Commands & Local URLs

### Terminal 1 — FastAPI Backend (`http://127.0.0.1:8002`)
```powershell
cd D:\projects\PathWise\backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8002
```
- **Health Check:** `http://127.0.0.1:8002/api/v1/health` (expected: `{"status":"ok","gemini_configured":true,...}`)
- **API Docs (Swagger):** `http://127.0.0.1:8002/docs`

### Terminal 2 — React + Vite Frontend (`http://localhost:5173`)
```powershell
cd D:\projects\PathWise
npm run dev
```
- **Application URL:** `http://localhost:5173/`

---

## 2. Pre-Demo Quick Check (2 Minutes)
1. Confirm `http://127.0.0.1:8002/api/v1/health` returns `200 OK` with `"status": "ok"`.
2. Open `http://localhost:5173/login` and verify **0 console errors**.
3. Use a dedicated demo student account (register a fresh demo account via `/register` with 5-minute Email OTP, or sign in with your demo credentials).

---

## 3. Step-by-Step Feature Demonstration Sequence

### Step 1 — Branding, Auth & Accessibility (`/login`, `/register`, `/forgot-password`)
1. Show `PathWiseLogo` branding, Light/Dark mode toggle, and Language selector (`English` / `తెలుగు` / `हिन्दी`).
2. Briefly show `/register` (5-minute Email OTP flow) and `/forgot-password` (header toggles + password reset link).
3. Demonstrate protected route guard by visiting `/student/overview` while signed out (redirects to `/`).
4. Sign in on `/login` with your demo student account.

### Step 2 — Student Dashboard & Chitti AI Companion (`/student/overview`)
1. Show summary cards (`Subjects`, `Topics Tracked`, `Daily Study Target`, recent activity).
2. Click the floating **Chitti** 3D robot companion at bottom-right to open the chat drawer, ask a quick performance or study question, and close it.

### Step 3 — Profile & Subjects (`/student/profile`, `/student/subjects`)
1. On **Student Profile**, update `Institution` (e.g., `Demo University`), click **Save Profile**, refresh the page, and show Firestore persistence.
2. On **Subjects**, create a subject (e.g., `Python Programming`) and add a topic (e.g., `Recursion`, marked `Weak`).

### Step 4 — StudySync Planner & Gemini AI Timetable (`/student/studysync`)
1. Add a **Manual Study Session** (`Python Programming — Recursion`, `17:00 – 18:00`) and mark it **Complete** (show Daily Study Goal progress bar updating).
2. Click **Generate AI Timetable**, select `Python Programming`, click **Preview Generated Schedule**, and show Gemini AI's non-overlapping study plan.

### Step 5 — Assessments & StudyHeatmap (`/student/assessments`, `/student/studyheatmap`)
1. On **Assessments**, log a demo quiz score (e.g., `8 / 10` on `Python Programming` / `Recursion`).
2. Navigate to **StudyHeatmap** and show `80%` Overall Accuracy, the topic heatmap badge, `Subject-Wise Accuracy (%)`, and `Improvement Over Time` charts.

### Step 6 — AI Learning Assistant (`/student/assistant`)
1. Ask a topic question (e.g., `"Explain recursion briefly"`) -> show Gemini AI explanation.
2. Show **Generate Exam Questions** (e.g., `5` English MCQs + Answer Evaluation) and **Attach PDF/Image** (`15 MB` cap).

### Step 7 — SkillForge (`/student/skillforge`)
1. Open **SkillForge** from the sidebar.
2. Filter by Category (`Programming Skills`) and Level (`Beginner`), click **Start Roadmap (Step 1)**, and reload to show Firestore progress persistence (`25% complete`).

### Step 8 — Study Materials Private PDFs (`/student/materials`)
1. Upload a small sample PDF (`<= 10 MB`) under `Python Programming` -> stored in Cloudinary as `type="private"`.
2. Click the PDF to open the **Full-Screen PDF Viewer** (fetches a short-lived backend-signed URL via `/api/v1/materials/signed-url`).

### Step 9 — Notifications & Settings (`/student/notifications`, `/student/settings`)
1. On **Notifications**, create a study reminder with `AM/PM` time selection (`9:00 AM`).
2. On **Settings**, show Light/Dark theme, Language selector, **Download My Data (JSON)** export, and **Delete Account** safety confirmation.
3. Show mobile responsiveness (`390×844` via DevTools) and click **Sign Out**.

---

## 4. Known Honest Limitations (If Asked During Review)
- **Legacy PDFs (`BUG-F01`):** `6` older student PDFs on Cloudinary `raw/upload` await `D:\secure\pathwise-service-account.json` to run `migrate_public_pdfs.py --migrate` (new uploads are already `type="private"`).
- **Production Infrastructure:** Not yet deployed to public HTTPS; `firebase deploy --only firestore:rules,storage`, transactional email (`SPF`/`DKIM`/`DMARC`), and Blaze Firestore backups are documented in `docs/PRODUCTION_RUNBOOK.md` and awaiting approval.
- **Admin Dashboard:** Intentionally excluded from current scope.
