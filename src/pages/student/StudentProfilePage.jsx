import { useEffect, useState } from 'react';
import { updateUserProfile } from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

const EDUCATION_LEVELS = [
  { value: 'school', label: 'School Student' },
  { value: 'college', label: 'College Student' },
  { value: 'university', label: 'University Student' },
  { value: 'competitive_exam', label: 'Competitive Exam Aspirant' },
  { value: 'programming', label: 'Programming Learner' },
  { value: 'professional_skills', label: 'Professional Skill Development' },
];

export default function StudentProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const { setLanguage, t } = useTranslation();

  const [displayName, setDisplayName] = useState('');
  const [educationLevel, setEducationLevel] = useState('college');
  const [institution, setInstitution] = useState('');
  const [category, setCategory] = useState('General');
  const [dailyStudyHours, setDailyStudyHours] = useState(2);
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [learningGoals, setLearningGoals] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setEducationLevel(profile.educationLevel || 'college');
    setInstitution(profile.institution || '');
    setCategory(profile.category || 'General');
    setDailyStudyHours(profile.dailyStudyHours ?? 2);
    setPreferredLanguage(profile.preferredLanguage || 'en');
    setLearningGoals(profile.learningGoals || '');
  }, [profile]);

  async function handleSave(e) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await updateUserProfile(user.uid, {
        displayName: displayName.trim(),
        educationLevel,
        institution: institution.trim(),
        category: category.trim(),
        dailyStudyHours: Number(dailyStudyHours),
        preferredLanguage,
        learningGoals: learningGoals.trim(),
      });
      setLanguage(preferredLanguage);
      await refreshProfile(user);
      setMessage('Profile saved successfully.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-xl font-bold text-slate-900 dark:text-white">
        {t('nav.profile')}
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Customize your education level, study availability, and learning goals.
      </p>

      {message && (
        <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Education Level
            </label>
            <select
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {EDUCATION_LEVELS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">
              School / College / University
            </label>
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              placeholder="e.g. JNTU / XYZ High School"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Course or Exam Category
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              placeholder="e.g. B.Tech CSE, NEET, GATE, Full-Stack"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">
              Available Daily Study Hours
            </label>
            <input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={dailyStudyHours}
              onChange={(e) => setDailyStudyHours(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Preferred Language
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">
            Learning Goals
          </label>
          <textarea
            rows={3}
            value={learningGoals}
            onChange={(e) => setLearningGoals(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            placeholder="Describe your target exams, skills, or academic milestones..."
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
