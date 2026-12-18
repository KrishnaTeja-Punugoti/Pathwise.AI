import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Code2, Wrench } from 'lucide-react';
import {
  getUserSkillProgress,
  upsertSkillProgress,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiRequest } from '../../services/apiClient';

export default function SkillForgePage() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();

  const [category, setCategory] = useState('all');
  const [level, setLevel] = useState('beginner');
  const [skills, setSkills] = useState([]);
  const [progressList, setProgressList] = useState([]);
  const [error, setError] = useState('');

  const loadRecommendations = useCallback(async () => {
    if (!user) return;
    setError('');
    try {
      const [recRes, prog] = await Promise.all([
        apiRequest('/skills/recommend', {
          method: 'POST',
          body: JSON.stringify({
            category,
            currentLevel: level,
            learningGoals: profile?.learningGoals || '',
          }),
        }),
        getUserSkillProgress(user.uid),
      ]);
      setSkills(recRes.skills || []);
      setProgressList(prog);
    } catch (err) {
      setError(err.message || 'Failed to load SkillForge roadmaps.');
    }
  }, [user, category, level, profile?.learningGoals]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  async function handleAdvanceStep(skill, nextCompleted, hasExisting) {
    if (!user) return;
    try {
      await upsertSkillProgress(
        user.uid,
        {
          skillId: skill.skillId,
          skillName: skill.skillName,
          category: skill.category,
          level,
          completedSteps: nextCompleted,
          totalSteps: skill.roadmapSteps.length,
        },
        hasExisting
      );
      await loadRecommendations();
    } catch (err) {
      setError(err.message || 'Failed to save skill progress.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
            <Wrench className="h-6 w-6 text-sky-600" />
            {t('nav.skillforge')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Academic, programming, technical, and career skill roadmaps with practical exercises.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Categories</option>
            <option value="academic">Academic Skills</option>
            <option value="programming">Programming Skills</option>
            <option value="technical">Technical Skills</option>
            <option value="career">Career Skills</option>
          </select>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {skills.map((skill) => {
          const prog = progressList.find((p) => p.skillId === skill.skillId);
          const completedSteps = prog?.completedSteps || 0;
          const totalSteps = skill.roadmapSteps.length;
          const percent = Math.round((completedSteps / totalSteps) * 100);

          return (
            <div
              key={skill.skillId}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium uppercase text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                    {skill.category}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {percent}% complete
                  </span>
                </div>
                <h2 className="mt-2 flex items-center gap-2 text-lg font-bold">
                  <Code2 className="h-4 w-4 text-indigo-500" />
                  {skill.skillName}
                </h2>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-sky-600 transition-all"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <h3 className="mt-4 text-xs font-semibold uppercase text-slate-500">
                  Roadmap Steps
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {skill.roadmapSteps.map((step, idx) => {
                    const done = idx < completedSteps;
                    return (
                      <li key={idx} className="flex items-center gap-2">
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-700'
                          }`}
                        />
                        <span className={done ? 'line-through opacity-70' : ''}>
                          {step}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                  <p className="font-semibold">Practical Exercises:</p>
                  <ul className="mt-1 list-disc pl-4 text-slate-600 dark:text-slate-300">
                    {skill.exercises.map((ex, i) => (
                      <li key={i}>{ex}</li>
                    ))}
                  </ul>
                  <p className="mt-2">
                    <strong>Mini-Project:</strong> {skill.miniProject}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={completedSteps >= totalSteps}
                  onClick={() => handleAdvanceStep(skill, completedSteps + 1, Boolean(prog))}
                  className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {completedSteps === 0
                    ? 'Start Roadmap (Step 1)'
                    : completedSteps >= totalSteps
                    ? 'Roadmap Completed'
                    : `Complete Step ${completedSteps + 1}`}
                </button>
                {completedSteps > 0 && (
                  <button
                    type="button"
                    onClick={() => handleAdvanceStep(skill, 0, Boolean(prog))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
