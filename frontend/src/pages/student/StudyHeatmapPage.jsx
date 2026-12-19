import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Flame, Info, TrendingUp } from 'lucide-react';
import {
  getUserAssessmentResults,
  getUserTopics,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiRequest } from '../../services/apiClient';

const HEATMAP_STYLES = {
  strong:
    'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200',
  average:
    'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  weak:
    'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200',
  provisional:
    'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200',
};

export default function StudyHeatmapPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    async function loadAnalytics() {
      try {
        const [results, topics] = await Promise.all([
          getUserAssessmentResults(user.uid),
          getUserTopics(user.uid),
        ]);
        const data = await apiRequest('/analytics/studyheatmap', {
          method: 'POST',
          body: JSON.stringify({
            results: results.map((r) => ({
              id: r.id,
              assessmentTitle: r.assessmentTitle,
              subjectId: r.subjectId,
              subjectName: r.subjectName || '',
              topicId: r.topicId || '',
              topicName: r.topicName || 'General',
              score: Number(r.score),
              maxScore: Number(r.maxScore),
              accuracy: Number(r.accuracy),
              incorrectQuestionNotes: r.incorrectQuestionNotes || '',
            })),
            topics: topics.map((top) => ({
              id: top.id,
              subjectId: top.subjectId,
              name: top.name,
            })),
          }),
        });
        if (active) setAnalytics(data);
      } catch (err) {
        if (active) setError(err.message || 'Failed to compute StudyHeatmap.');
      }
    }
    loadAnalytics();
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <Flame className="h-6 w-6 text-amber-500" />
          {t('nav.studyheatmap')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Subject-wise performance, topic strength/weakness heatmap, and revision guidance.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      {analytics && (
        <>
          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{analytics.formula}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Overall Accuracy</p>
              <p className="mt-1 text-2xl font-bold">{analytics.overallAccuracy}%</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Assessments Analyzed</p>
              <p className="mt-1 text-2xl font-bold">{analytics.totalAssessments}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Topics Needing Revision</p>
              <p className="mt-1 text-2xl font-bold">
                {analytics.revisionRecommendations.length}
              </p>
            </div>
          </div>

          {/* Interactive Color-Coded Topic Heatmap */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">Topic Learning Heatmap</h2>
            {analytics.topicHeatmap.length === 0 ? (
              <p className="py-6 text-sm text-slate-400">
                Record assessments to populate your topic heatmap.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {analytics.topicHeatmap.map((item) => (
                  <div
                    key={item.topicKey}
                    className={`rounded-xl border p-4 ${
                      HEATMAP_STYLES[item.status] || HEATMAP_STYLES.provisional
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs uppercase font-semibold">
                      <span>{item.subjectName}</span>
                      <span>{item.status}</span>
                    </div>
                    <p className="mt-1 text-base font-bold">{item.topicName}</p>
                    <p className="mt-2 text-xs">
                      Avg Accuracy: <strong>{item.avgAccuracy}%</strong> ({item.attempts}{' '}
                      attempt{item.attempts === 1 ? '' : 's'})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recharts Visualizations */}
          {analytics.totalAssessments > 0 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 font-semibold">Subject-Wise Accuracy (%)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.subjectPerformance}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="subjectName" fontSize={12} />
                      <YAxis domain={[0, 100]} fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="avgAccuracy" radius={[6, 6, 0, 0]}>
                        {analytics.subjectPerformance.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={
                              entry.avgAccuracy >= 80
                                ? '#10b981'
                                : entry.avgAccuracy >= 60
                                ? '#f59e0b'
                                : '#ef4444'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 flex items-center gap-2 font-semibold">
                  <TrendingUp className="h-4 w-4 text-indigo-500" />
                  Improvement Over Time
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.trend}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="label" fontSize={11} />
                      <YAxis domain={[0, 100]} fontSize={12} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="accuracy"
                        stroke="#4f46e5"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* Revision Recommendations & Frequent Mistakes */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Revision Recommendations
              </h2>
              {analytics.revisionRecommendations.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  No revision alerts right now.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {analytics.revisionRecommendations.map((rec, i) => (
                    <li
                      key={i}
                      className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60"
                    >
                      <strong>
                        {rec.subjectName} — {rec.topicName}
                      </strong>
                      <p className="text-slate-500">{rec.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-semibold">Frequently Incorrect Concepts</h2>
              {analytics.frequentMistakes.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  Add missed concept notes when recording assessments to track recurring mistakes.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {analytics.frequentMistakes.map((m, i) => (
                    <li
                      key={i}
                      className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
                    >
                      <span>{m.questionTopic}</span>
                      <span className="font-semibold text-rose-600">
                        {m.count}x
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
