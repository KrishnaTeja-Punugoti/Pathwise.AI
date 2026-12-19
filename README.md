# PathWise — AI Personalized Learning Platform

## Project Structure

```text
PathWise/
├── frontend/          # React 19 + Vite + Tailwind CSS web app (Vercel rootDir: frontend)
│   ├── src/
│   ├── public/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── vercel.json
│   └── .env.example
├── backend/           # Python 3.13 + FastAPI REST API (Render rootDir: backend)
│   ├── app/
│   ├── scripts/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── requirements.txt
│   └── .env.example
├── database/          # Firebase Firestore & Storage rules and indexes
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   ├── storage.rules
│   └── README.md
├── docs/              # Architecture, production runbook & testing reports
├── firebase.json      # Firebase CLI config (references database/*)
├── .firebaserc        # Firebase project alias
└── render.yaml        # Render Blueprint (backend + shared Redis)
```

For full system architecture, API flow diagrams, database schema, and security controls, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quick Start (Local Development)

### 1. Backend (`http://127.0.0.1:8002`)
```powershell
cd D:\projects\PathWise\backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8002
```

### 2. Frontend (`http://localhost:5173`)
```powershell
cd D:\projects\PathWise\frontend
npm run dev
```

### 3. Database Rules Deploy (from repo root)
```powershell
cd D:\projects\PathWise
npx -y firebase-tools@latest deploy --only firestore:rules,storage --project pathwise-ai-learning-2026
```
