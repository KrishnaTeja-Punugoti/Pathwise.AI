import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckSquare, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import {
  createAssessmentResult,
  deleteAssessmentResult,
  getUserAssessmentResults,
  getUserSubjects,
  getUserTopics,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

function formatCompletedAt(createdAt) {
  if (!createdAt) return 'Recorded just now';
  if (typeof createdAt.toDate === 'function') {
    return createdAt.toDate().toLocaleString();
  }
  if (typeof createdAt.seconds === 'number') {
    return new Date(createdAt.seconds * 1000).toLocaleString();
  }
  return String(createdAt);
}

function getTimestampSeconds(createdAt) {
  if (!createdAt) return 0;
  if (typeof createdAt.seconds === 'number') return createdAt.seconds;
  if (typeof createdAt.toDate === 'function') {
    return Math.floor(createdAt.toDate().getTime() / 1000);
  }
  return 0;
}

export default function AssessmentsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [results, setResults] = useState([]);
  const [selectedResultId, setSelectedResultId] = useState(null);
  const [assessmentTitle, setAssessmentTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [score, setScore] = useState(8);
  const [maxScore, setMaxScore] = useState(10);
  const [incorrectNotes, setIncorrectNotes] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [subs, tops, res] = await Promise.all([
        getUserSubjects(user.uid),
        getUserTopics(user.uid),
        getUserAssessmentResults(user.uid),
      ]);
      setSubjects(subs);
      setTopics(tops);
      const sorted = [...res].sort(
        (a, b) => getTimestampSeconds(b.createdAt) - getTimestampSeconds(a.createdAt)
      );
      setResults(sorted);
      if (subs.length > 0 && !subjectId) {
        setSubjectId(subs[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load assessments.');
    }
  }, [user, subjectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredTopics = useMemo(
    () => topics.filter((top) => top.subjectId === subjectId),
    [topics, subjectId]
  );

  async function handleAddResult(e) {
    e.preventDefault();
    if (!user || !subjectId || !assessmentTitle.trim()) return;
    setError('');
    if (Number(score) > Number(maxScore) || Number(maxScore) <= 0) {
      setError('Score must be between 0 and Max Score.');
      return;
    }

    const subj = subjects.find((s) => s.id === subjectId);
    const top = topics.find((item) => item.id === topicId);

    try {
      await createAssessmentResult(user.uid, {
        assessmentTitle: assessmentTitle.trim(),
        subjectId,
        subjectName: subj?.name || '',
        topicId: top?.id || '',
        topicName: top?.name || 'General',
        score: Number(score),
        maxScore: Number(maxScore),
        incorrectQuestionNotes: incorrectNotes.trim(),
      });
      setAssessmentTitle('');
      setIncorrectNotes('');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to save assessment result.');
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {t('nav.assessments')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Record assessment scores and click any result to view full exam details and completion time.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleAddResult}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-semibold">Record Assessment Result</h2>
          <input
            type="text"
            required
            placeholder="Assessment title (e.g. DP Quiz 1)"
            value={assessmentTitle}
            onChange={(e) => setAssessmentTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <select
            required
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setTopicId('');
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Select Subject...</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">General / All Topics</option>
            {filteredTopics.map((top) => (
              <option key={top.id} value={top.id}>
                {top.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Score</label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Max Score</label>
              <input
                type="number"
                min={1}
                step="any"
                required
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <input
            type="text"
            placeholder="Missed concepts (comma-separated, optional)"
            value={incorrectNotes}
            onChange={(e) => setIncorrectNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={subjects.length === 0}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Save Result
          </button>
        </form>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-indigo-600" />
            <h2 className="font-semibold">Recent Assessment Results</h2>
          </div>

          {results.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No assessment results recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {results.map((r) => {
                const isExpanded = selectedResultId === r.id;
                const completedAtText = formatCompletedAt(r.createdAt);
                const statusLabel =
                  r.accuracy >= 80
                    ? 'Strong'
                    : r.accuracy >= 60
                    ? 'Average'
                    : 'Needs Revision';

                return (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setSelectedResultId((prev) => (prev === r.id ? null : r.id))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedResultId((prev) => (prev === r.id ? null : r.id));
                        }
                      }}
                      className="flex cursor-pointer items-center justify-between gap-3 p-3 hover:bg-slate-100/70 dark:hover:bg-slate-800/70"
                    >
                      <div>
                        <p className="text-sm font-semibold">{r.assessmentTitle}</p>
                        <p className="text-xs text-slate-500">
                          {r.subjectName} — {r.topicName || 'General'} | Score: {r.score}/
                          {r.maxScore} ({r.accuracy}%)
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                          <CalendarClock className="h-3.5 w-3.5" />
                          Completed: {completedAtText}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            await deleteAssessmentResult(r.id);
                            await loadData();
                          }}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                          aria-label="Delete result"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="space-y-3 border-t border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-900">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <p>
                            <strong>Subject:</strong> {r.subjectName || 'General'}
                          </p>
                          <p>
                            <strong>Topic:</strong> {r.topicName || 'General'}
                          </p>
                          <p>
                            <strong>Score:</strong> {r.score} / {r.maxScore} ({r.accuracy}%)
                          </p>
                          <p>
                            <strong>Performance:</strong> {statusLabel}
                          </p>
                          <p className="sm:col-span-2">
                            <strong>Completed On:</strong> {completedAtText}
                          </p>
                          <p className="sm:col-span-2">
                            <strong>Missed Concepts / Notes:</strong>{' '}
                            {r.incorrectQuestionNotes || 'None recorded'}
                          </p>
                        </div>

                        {Array.isArray(r.questionDetails) && r.questionDetails.length > 0 && (
                          <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              Questions & Your Answers ({r.questionDetails.length})
                            </p>
                            {r.questionDetails.map((q, idx) => (
                              <div
                                key={q.id || idx}
                                className={`rounded-lg border p-2.5 ${
                                  q.isCorrect
                                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20'
                                    : 'border-rose-200 bg-rose-50/50 dark:border-rose-900 dark:bg-rose-950/20'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-medium">
                                    Q{idx + 1}. {q.prompt}
                                  </p>
                                  <span
                                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                      q.isCorrect
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                                        : 'bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200'
                                    }`}
                                  >
                                    {q.isCorrect ? 'Correct' : 'Incorrect'}
                                  </span>
                                </div>
                                <p className="mt-1">
                                  <strong>Your Answer:</strong> {q.studentAnswer}
                                </p>
                                <p className="mt-0.5">
                                  <strong>Expected Answer:</strong> {q.correctAnswer}
                                </p>
                                {q.explanation && (
                                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                                    <strong>Explanation:</strong> {q.explanation}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
