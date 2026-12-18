# PathWise AI — Personalized Learning Platform

> Understand your weaknesses. Plan your learning. Build your future.

## Stack
- **Frontend:** React.js (JavaScript), Vite, Tailwind CSS, React Router, Recharts, Lucide Icons
- **Backend:** Python 3.13, FastAPI, Pydantic, Firebase Admin SDK
- **Database & Auth:** Firebase Authentication (Email/Password + Google Sign-In) & Cloud Firestore (`pathwise-ai-learning-2026`)
- **File Storage:** Cloudinary (`uploaded_materials` metadata in Firestore)
- **Languages:** English, Telugu (`తెలుగు`), Hindi (`हिन्दी`)

## Local Development

### 1. Start the FastAPI Backend
```powershell
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Start the React Frontend
```powershell
npm run dev
```
App URL: `http://localhost:5173/`

### 3. Build & Lint
```powershell
npm run build
npm run lint
```
"# Pathwise.AI" 
