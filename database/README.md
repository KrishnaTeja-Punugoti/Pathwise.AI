# PathWise — Database (Firebase Firestore & Storage)

This folder contains the Firebase Firestore and Storage configuration for project `pathwise-ai-learning-2026`.

## Files
- `firestore.rules` — Owner-scoped Cloud Firestore security rules (student isolation, role-escalation protection, `10 MB` cap on `uploaded_materials`, self-service `users/{uid}` deletion).
- `firestore.indexes.json` — Firestore composite indexes.
- `storage.rules` — Firebase Storage rules (`10 MB` PDF cap, owner-scoped read/write/delete).

## Primary Firestore Collections
- `users` — Student profiles and preferences
- `subjects` — Student subjects and topics
- `study_sessions` — StudySync scheduled and completed sessions
- `study_plans` — Generated/saved study plans
- `assessment_results` — Quiz/exam scores and per-question details
- `uploaded_materials` — Private Cloudinary PDF metadata
- `skill_progress` — SkillForge roadmap step progress
- `notifications` — In-app and email reminder schedules

## Deploy Rules (from repo root)
```powershell
npx -y firebase-tools@latest deploy --only firestore:rules,storage --project pathwise-ai-learning-2026
```

For automated backups and staging restore instructions, see [PRODUCTION_RUNBOOK.md](../docs/PRODUCTION_RUNBOOK.md).
