import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Edit2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  createNotification,
  createStudyPlanRecord,
  createStudySession,
  deleteStudySession,
  getUserNotifications,
  getUserStudySessions,
  getUserSubjects,
  getUserTopics,
  updateStudySession,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiRequest } from '../../services/apiClient';

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateStr, offset) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export default function StudySyncPage() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();

  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [remindingId, setRemindingId] = useState(null);
  const [bulkReminding, setBulkReminding] = useState(false);
  const [viewMode, setViewMode] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayStr);
  const [scheduleSubjectFilter, setScheduleSubjectFilter] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Manual session form state
  const [editingId, setEditingId] = useState(null);
  const [editingSession, setEditingSession] = useState(null);
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [date, setDate] = useState(getTodayStr);
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('18:00');
  const [priority, setPriority] = useState('medium');
  const [notes, setNotes] = useState('');
  const [autoReminder, setAutoReminder] = useState(true);

  // AI generator state
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiSubjectId, setAiSubjectId] = useState('all');
  const [aiDays, setAiDays] = useState(7);
  const [aiDailyHours, setAiDailyHours] = useState(profile?.dailyStudyHours || 2);
  const [aiDuration, setAiDuration] = useState(60);
  const [aiExamDate, setAiExamDate] = useState('');
  const [aiPreview, setAiPreview] = useState(null);
  const [aiNote, setAiNote] = useState('');
  const [generating, setGenerating] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [subs, tops, sess, notifs] = await Promise.all([
        getUserSubjects(user.uid),
        getUserTopics(user.uid),
        getUserStudySessions(user.uid),
        getUserNotifications(user.uid),
      ]);
      setSubjects(subs);
      setTopics(tops);
      setReminders(notifs);
      const sorted = [...sess].sort((a, b) =>
        `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
      );
      setSessions(sorted);
      if (subs.length > 0 && !subjectId) {
        setSubjectId(subs[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load StudySync data.');
    }
  }, [user, subjectId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredTopics = useMemo(
    () => topics.filter((top) => top.subjectId === subjectId),
    [topics, subjectId]
  );

  const visibleDates = useMemo(() => {
    if (viewMode === 'daily') return [selectedDate];
    return Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i));
  }, [viewMode, selectedDate]);

  const visibleSessions = useMemo(
    () =>
      sessions.filter((s) => {
        if (!visibleDates.includes(s.date)) return false;
        if (scheduleSubjectFilter === 'all') return true;
        return (
          s.subjectId === scheduleSubjectFilter ||
          s.subjectName === scheduleSubjectFilter
        );
      }),
    [sessions, visibleDates, scheduleSubjectFilter]
  );

  const selectedFilterSubjectName = useMemo(() => {
    if (scheduleSubjectFilter === 'all') return '';
    return (
      subjects.find((s) => s.id === scheduleSubjectFilter)?.name ||
      scheduleSubjectFilter
    );
  }, [subjects, scheduleSubjectFilter]);

  const todayStr = getTodayStr();
  const todaySessions = sessions.filter((s) => s.date === todayStr);
  const todayCompletedMinutes = todaySessions
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + Math.max(0, toMinutes(s.endTime) - toMinutes(s.startTime)), 0);
  const goalMinutes = Math.round((profile?.dailyStudyHours || 2) * 60);
  const goalPercent = Math.min(100, Math.round((todayCompletedMinutes / Math.max(1, goalMinutes)) * 100));

  const pendingTodayCount = todaySessions.filter((s) => s.status === 'pending').length;

  function hasSessionReminder(sess) {
    return reminders.some(
      (n) =>
        n.type === 'reminder' &&
        n.scheduledDate === sess.date &&
        n.scheduledTime === sess.startTime &&
        (n.subjectName || '') === (sess.subjectName || '')
    );
  }

  async function scheduleSessionReminder(sess) {
    const title = `Study: ${sess.subjectName || 'Session'}${sess.topicName ? ` - ${sess.topicName}` : ''}`.slice(0, 120);
    const message = (
      sess.notes?.trim() ||
      `Scheduled StudySync session (${sess.startTime}–${sess.endTime}) for ${sess.subjectName || 'your subject'}.`
    ).slice(0, 500);

    let emailStatus = 'scheduled';
    let reminderId = '';
    try {
      reminderId = await createNotification(user.uid, {
        title,
        message,
        type: 'reminder',
        subjectName: (sess.subjectName || '').slice(0, 120),
        topicName: (sess.topicName || '').slice(0, 120),
        scheduledDate: sess.date,
        scheduledTime: sess.startTime,
        sendEmail: true,
        emailStatus: 'pending',
      });
      const emailRes = await apiRequest('/notifications/schedule-email', {
        method: 'POST',
        body: JSON.stringify({
          reminderId,
          title,
          message,
          subjectName: sess.subjectName || '',
          topicName: sess.topicName || '',
          scheduledDate: sess.date,
          scheduledTime: sess.startTime,
        }),
      });
      emailStatus = emailRes?.status || 'scheduled';
    } catch {
      emailStatus = reminderId ? 'in_app_only' : 'failed';
    }
    return { reminderId, emailStatus };
  }

  async function handleSetSessionReminder(sess) {
    if (!user) return;
    setError('');
    setNotice('');
    setRemindingId(sess.id);
    try {
      const { reminderId, emailStatus } = await scheduleSessionReminder(sess);
      if (!reminderId) {
        setError('Could not save reminder notification.');
        return;
      }
      await loadAll();
      setNotice(
        emailStatus === 'in_app_only'
          ? `In-app reminder saved for ${sess.subjectName} (${sess.date} ${sess.startTime}).`
          : `Notification & email reminder set for ${sess.subjectName} (${sess.date} ${sess.startTime}).`
      );
    } finally {
      setRemindingId(null);
    }
  }

  async function handleRemindAllPending() {
    if (!user) return;
    const unreminded = visibleSessions.filter(
      (s) => s.status !== 'completed' && !hasSessionReminder(s)
    );
    if (unreminded.length === 0) {
      setNotice('All pending sessions in this view already have reminders.');
      return;
    }
    setError('');
    setNotice('');
    setBulkReminding(true);
    let created = 0;
    try {
      for (const sess of unreminded) {
        const { reminderId } = await scheduleSessionReminder(sess);
        if (reminderId) created += 1;
      }
      await loadAll();
      setNotice(`Set ${created} reminder(s) for your ${viewMode === 'daily' ? 'Daily' : 'Weekly'} Schedule.`);
    } finally {
      setBulkReminding(false);
    }
  }

  function resetManualForm() {
    setEditingId(null);
    setEditingSession(null);
    setTopicId('');
    setDate(selectedDate);
    setStartTime('17:00');
    setEndTime('18:00');
    setPriority('medium');
    setNotes('');
  }

  function startEditSession(sess) {
    setError('');
    setNotice('');
    setEditingId(sess.id);
    setEditingSession(sess);
    setSubjectId(sess.subjectId || '');
    setTopicId(sess.topicId || '');
    setDate(sess.date);
    setStartTime(sess.startTime);
    setEndTime(sess.endTime);
    setPriority(sess.priority || 'medium');
    setNotes(sess.notes || '');
  }

  async function handleSaveManualSession(e) {
    e.preventDefault();
    if (!user || !subjectId) return;
    setError('');
    setNotice('');

    if (endTime <= startTime) {
      setError('End time must be after start time.');
      return;
    }

    try {
      const overlapRes = await apiRequest('/study-plans/check-overlap', {
        method: 'POST',
        body: JSON.stringify({
          date,
          startTime,
          endTime,
          excludeSessionId: editingId,
          existingSessions: sessions.map((s) => ({
            id: s.id,
            date: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
            subjectId: s.subjectId,
            subjectName: s.subjectName || '',
            topicId: s.topicId || '',
            topicName: s.topicName || '',
            priority: s.priority,
            status: s.status,
          })),
        }),
      });

      if (overlapRes.hasOverlap) {
        const c = overlapRes.conflict;
        setError(
          `Session overlaps with "${c.subjectName || 'existing session'}" (${c.startTime}–${c.endTime}).`
        );
        return;
      }

      const subj = subjects.find((s) => s.id === subjectId);
      const top = topics.find((item) => item.id === topicId);
      const preservedTopicName =
        top?.name ||
        (editingSession && (editingSession.topicId || '') === topicId
          ? editingSession.topicName || ''
          : '');

      const payload = {
        subjectId,
        subjectName: subj?.name || editingSession?.subjectName || '',
        topicId: top?.id || (preservedTopicName ? editingSession?.topicId || '' : ''),
        topicName: preservedTopicName,
        date,
        startTime,
        endTime,
        priority,
        notes: notes.trim(),
      };

      if (editingId) {
        await updateStudySession(editingId, payload);
        setNotice('Study session updated.');
      } else {
        await createStudySession(user.uid, {
          ...payload,
          status: 'pending',
          source: 'manual',
        });
        if (autoReminder) {
          const { reminderId } = await scheduleSessionReminder({ ...payload });
          setNotice(
            reminderId
              ? 'Manual study session added with notification & email reminder.'
              : 'Manual study session added (reminder could not be scheduled).'
          );
        } else {
          setNotice('Manual study session added.');
        }
      }
      resetManualForm();
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not save study session.');
    }
  }

  async function handleToggleComplete(sess) {
    const nextStatus = sess.status === 'completed' ? 'pending' : 'completed';
    await updateStudySession(sess.id, { status: nextStatus });
    await loadAll();
  }

  async function handleDeleteSession(sessionId) {
    await deleteStudySession(sessionId);
    await loadAll();
  }

  async function handleGenerateAiSchedule() {
    if (!user) return;
    setError('');
    setGenerating(true);
    try {
      const subjectMap = Object.fromEntries(subjects.map((s) => [s.id, s.name]));
      const selectedSubjectName =
        aiSubjectId !== 'all' ? subjectMap[aiSubjectId] || '' : '';
      const topicInputs = topics.map((top) => ({
        id: top.id,
        subjectId: top.subjectId,
        subjectName: subjectMap[top.subjectId] || '',
        name: top.name,
        knowledgeLevel: top.knowledgeLevel || 'average',
      }));

      const res = await apiRequest('/study-plans/generate', {
        method: 'POST',
        body: JSON.stringify({
          startDate: selectedDate,
          days: Number(aiDays),
          dailyHours: Number(aiDailyHours),
          sessionDurationMinutes: Number(aiDuration),
          examDate: aiExamDate,
          learningGoals: profile?.learningGoals || '',
          selectedSubjectId: aiSubjectId,
          selectedSubjectName,
          subjects: subjects.map((s) => ({ id: s.id, name: s.name })),
          topics: topicInputs,
          existingSessions: sessions.map((s) => ({
            id: s.id,
            date: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
          })),
        }),
      });
      setAiPreview(res.sessions || []);
      setAiNote(res.note || '');
    } catch (err) {
      setError(err.message || 'Failed to generate AI timetable.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleApproveAiSchedule() {
    if (!user || !aiPreview?.length) return;
    setError('');
    try {
      const planId = await createStudyPlanRecord(user.uid, {
        title: `AI Study Plan (${selectedDate})`,
        mode: 'ai',
        examDate: aiExamDate,
        dailyHours: Number(aiDailyHours),
        status: 'active',
      });
      await Promise.all(
        aiPreview.map((slot) =>
          createStudySession(user.uid, { ...slot, planId, source: 'ai' })
        )
      );
      setAiPreview(null);
      setShowAiModal(false);
      setNotice(`Saved ${aiPreview.length} approved AI study sessions.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to save AI timetable.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t('nav.studysync')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manual timetable and Gemini AI schedule generator.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Sparkles className="h-4 w-4" />
            Generate AI Timetable
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* Daily Goal & Reminders */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Daily Study Goal ({todayCompletedMinutes} / {goalMinutes} min)</span>
            <span>{goalPercent}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Bell className="h-5 w-5 text-amber-500 shrink-0" />
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {pendingTodayCount > 0
              ? `Reminder: You have ${pendingTodayCount} pending study session(s) scheduled for today (${todayStr}).`
              : `All scheduled sessions for today (${todayStr}) are complete or clear.`}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Manual Timetable Form */}
        <form
          onSubmit={handleSaveManualSession}
          className={`space-y-3 rounded-xl border bg-white p-5 shadow-sm dark:bg-slate-900 ${
            editingId
              ? 'border-indigo-400 ring-1 ring-indigo-400/40 dark:border-indigo-500'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">
              {editingId ? 'Edit Study Session' : 'Manual Study Session'}
            </h2>
            {editingId && (
              <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                Updating current session
              </span>
            )}
          </div>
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
                {top.name} ({top.knowledgeLevel})
              </option>
            ))}
          </select>

          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <input
            type="text"
            placeholder="Session notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />

          {!editingId && (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoReminder}
                onChange={(e) => setAutoReminder(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Set notification & email reminder for this session</span>
            </label>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={subjects.length === 0}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {editingId ? 'Update Session' : 'Add Session'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetManualForm}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
            )}
          </div>
          {subjects.length === 0 && (
            <p className="text-xs text-amber-600">
              Add a subject on the Subjects page first.
            </p>
          )}
        </form>

        {/* Daily / Weekly Schedule List */}
        <div className="lg:col-span-2 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-indigo-600" />
              <h2 className="font-semibold">
                {viewMode === 'daily' ? 'Daily Schedule' : 'Weekly Schedule'}
                {selectedFilterSubjectName ? ` — ${selectedFilterSubjectName}` : ''}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter schedule by subject"
                value={scheduleSubjectFilter}
                onChange={(e) => setScheduleSubjectFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={() => setViewMode('daily')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'daily'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setViewMode('weekly')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'weekly'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Weekly
              </button>
              {visibleSessions.some(
                (s) => s.status !== 'completed' && !hasSessionReminder(s)
              ) && (
                <button
                  type="button"
                  disabled={bulkReminding}
                  onClick={handleRemindAllPending}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
                  title="Set notification and email reminders for all pending sessions shown"
                >
                  <Bell className="h-3.5 w-3.5" />
                  {bulkReminding ? 'Setting...' : 'Remind All'}
                </button>
              )}
            </div>
          </div>

          {visibleSessions.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No study sessions scheduled for this range.
            </p>
          ) : (
            <div className="space-y-2.5">
              {visibleSessions.map((sess) => (
                <div
                  key={sess.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 transition ${
                    editingId === sess.id
                      ? 'border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-500/40 dark:border-indigo-500 dark:bg-indigo-950/30'
                      : sess.status === 'completed'
                        ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                        : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => startEditSession(sess)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        startEditSession(sess);
                      }
                    }}
                    title="Click to edit this session"
                    className="min-w-0 flex-1 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{sess.date}</span>
                      <span>•</span>
                      <span>
                        {sess.startTime}–{sess.endTime}
                      </span>
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] uppercase dark:bg-slate-700">
                        {sess.priority}
                      </span>
                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {sess.source}
                      </span>
                      {editingId === sess.id && (
                        <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          Editing
                        </span>
                      )}
                      {hasSessionReminder(sess) && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <Bell className="h-2.5 w-2.5" />
                          Reminder set
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1 text-sm font-semibold ${
                        sess.status === 'completed' ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {sess.subjectName}
                      {sess.topicName ? ` — ${sess.topicName}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {sess.status !== 'completed' && !hasSessionReminder(sess) && (
                      <button
                        type="button"
                        disabled={remindingId === sess.id}
                        onClick={() => handleSetSessionReminder(sess)}
                        className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-400 dark:hover:bg-amber-950/60"
                        title="Set notification & email reminder"
                        aria-label="Set notification reminder"
                      >
                        <Bell className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(sess)}
                      className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                      title="Toggle completed"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditSession(sess)}
                      className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                      title="Edit session"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(sess.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                      title="Delete session"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AI Timetable Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">AI Study Timetable Generator</h2>
              <button
                type="button"
                onClick={() => {
                  setShowAiModal(false);
                  setAiPreview(null);
                }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Select Subject</label>
                <select
                  value={aiSubjectId}
                  onChange={(e) => setAiSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Days</label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={aiDays}
                  onChange={(e) => setAiDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Daily Study Hours
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={12}
                  step={0.5}
                  value={aiDailyHours}
                  onChange={(e) => setAiDailyHours(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Session Duration (min)
                </label>
                <select
                  value={aiDuration}
                  onChange={(e) => setAiDuration(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={90}>90 minutes</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Exam Date (optional)
                </label>
                <input
                  type="date"
                  value={aiExamDate}
                  onChange={(e) => setAiExamDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={generating || (subjects.length === 0 && topics.length === 0)}
              onClick={handleGenerateAiSchedule}
              className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {generating ? 'Generating with Gemini AI...' : 'Preview Generated Schedule'}
            </button>

            {subjects.length === 0 && topics.length === 0 && (
              <p className="mt-2 text-xs text-amber-600">
                Add at least one subject or topic under Subjects first.
              </p>
            )}

            {aiPreview && (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-slate-500">{aiNote}</p>
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {aiPreview.map((slot, i) => (
                    <div
                      key={i}
                      className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800"
                    >
                      <span>
                        {slot.date} ({slot.startTime}–{slot.endTime})
                      </span>
                      <span className="font-medium">
                        {slot.subjectName} — {slot.topicName} ({slot.priority})
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleApproveAiSchedule}
                    className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Approve & Save Schedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiPreview(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
