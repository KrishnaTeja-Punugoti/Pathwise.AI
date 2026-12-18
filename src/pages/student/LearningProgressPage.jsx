import { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { BookOpen, CalendarCheck, CheckCircle2, TrendingUp } from 'lucide-react';
import { db } from '../../firebase/firebase';
import {
  getUserAssessmentResults,
  getUserStudySessions,
  getUserSubjects,
  getUserTopics,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

export default function LearningProgressPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  const loadProgress = useCallback(async () => {
    if (!user) return;
    try {
      const [subs, tops, sess, res] = await Promise.all([
        getUserSubjects(user.uid),
        getUserTopics(user.uid),
        getUserStudySessions(user.uid),
        getUserAssessmentResults(user.uid),
      ]);
      setSubjects(subs);
      setTopics(tops);
      setSessions(sess);
      setResults(res);
    } catch (err) {
      setError(err.message || 'Failed to load learning progress.');
    }
  }, [user]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const completedSessions = sessions.filter((s) => s.status === 'completed').length;
  const sessionPercent = sessions.length
    ? Math.round((completedSessions / sessions.length) * 100)
    : 0;
  const strongTopics = topics.filter((top) => top.knowledgeLevel === 'strong').length;
  const avgAccuracy = results.length
    ? Math.round(
        (results.reduce((sum, r) => sum + Number(r.accuracy || 0), 0) /
          results.length) *
          10
      ) / 10
    : 0;

  const subjectSummaries = useMemo(() => {
    return subjects.map((subj) => {
      const subTopics = topics.filter((top) => top.subjectId === subj.id);
      const subMastered = subTopics.filter((top) => top.knowledgeLevel === 'strong').length;
      const subSessions = sessions.filter((s) => s.subjectId === subj.id);
      const subCompleted = subSessions.filter((s) => s.status === 'completed').length;
      const subResults = results.filter((r) => r.subjectId === subj.id);
      const subAvg = subResults.length
        ? Math.round(
            subResults.reduce((acc, r) => acc + Number(r.accuracy || 0), 0) /
              subResults.length
          )
        : null;
      const masteryPct = subTopics.length
        ? Math.round((subMastered / subTopics.length) * 100)
        : 0;

      return {
        ...subj,
        topicCount: subTopics.length,
        masteredCount: subMastered,
        masteryPct,
        sessionsDone: subCompleted,
        sessionsTotal: subSessions.length,
        avgAccuracy: subAvg,
      };
    });
  }, [subjects, topics, sessions, results]);

  async function handleUpdateKnowledge(topicId, nextLevel) {
    try {
      await updateDoc(doc(db, 'topics', topicId), {
        knowledgeLevel: nextLevel,
        updatedAt: serverTimestamp(),
      });
      await loadProgress();
    } catch (err) {
      setError(err.message || 'Could not update topic mastery.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <TrendingUp className="h-6 w-6 text-emerald-600" />
          {t('nav.progress')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Track study session completion, topic mastery, assessment averages, and skill roadmaps.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Overall Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CalendarCheck className="h-4 w-4 text-indigo-500" />
            StudySync Completion
          </div>
          <p className="mt-2 text-2xl font-bold">{sessionPercent}%</p>
          <p className="text-xs text-slate-400">
            {completedSessions} of {sessions.length} sessions
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            Topics Mastered
          </div>
          <p className="mt-2 text-2xl font-bold">
            {strongTopics} / {topics.length}
          </p>
          <p className="text-xs text-slate-400">Marked as Strong</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BookOpen className="h-4 w-4 text-amber-500" />
            Assessment Average
          </div>
          <p className="mt-2 text-2xl font-bold">{avgAccuracy}%</p>
          <p className="text-xs text-slate-400">{results.length} attempts</p>
        </div>
      </div>

      {/* Subject-by-Subject Progress */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold">Subject Progress</h2>
        {subjectSummaries.length === 0 ? (
          <p className="py-6 text-sm text-slate-400">
            Add subjects and topics to track your progress here.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {subjectSummaries.map((s) => (
              <div
                key={s.id}
                className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{s.name}</h3>
                    <p className="text-xs text-slate-500">
                      Topics mastered: {s.masteredCount}/{s.topicCount} • Sessions:{' '}
                      {s.sessionsDone}/{s.sessionsTotal}
                      {s.avgAccuracy !== null ? ` • Quiz avg: ${s.avgAccuracy}%` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {s.masteryPct}% mastery
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${s.masteryPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Topic Mastery Quick Updater */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold">Topic Mastery Tracker</h2>
        {topics.length === 0 ? (
          <p className="py-6 text-xs text-slate-400">No topics added yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {topics.map((top) => (
              <div
                key={top.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50"
              >
                <span className="font-medium">{top.name}</span>
                <select
                  value={top.knowledgeLevel || 'average'}
                  onChange={(e) => handleUpdateKnowledge(top.id, e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="weak">Weak</option>
                  <option value="average">Average</option>
                  <option value="strong">Strong</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
