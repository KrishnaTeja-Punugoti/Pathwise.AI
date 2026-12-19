import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, CalendarClock, Check, Mail, Plus, Trash2, X } from 'lucide-react';
import {
  createNotification,
  deleteNotification,
  getUserNotifications,
  getUserSubjects,
  getUserTopics,
  markNotificationRead,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiRequest } from '../../services/apiClient';

function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function to24HourTime(hour12, minute, meridiem) {
  let h = Number(hour12) % 12;
  if (meridiem === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function format12HourTime(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const meridiem = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${meridiem}`;
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const [items, setItems] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [showForm, setShowForm] = useState(false);

  const [subjectName, setSubjectName] = useState('General Study');
  const [topicName, setTopicName] = useState('');
  const [title, setTitle] = useState('');
  const [scheduledDate, setScheduledDate] = useState(getTodayStr);
  const [hour12, setHour12] = useState('6');
  const [minute, setMinute] = useState('00');
  const [meridiem, setMeridiem] = useState('PM');
  const [type, setType] = useState('reminder');
  const [sendEmail, setSendEmail] = useState(true);
  const [message, setMessage] = useState('');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [list, subs, tops] = await Promise.all([
        getUserNotifications(user.uid),
        getUserSubjects(user.uid),
        getUserTopics(user.uid),
      ]);
      setItems(list);
      setSubjects(subs);
      setTopics(tops);
    } catch (err) {
      setError(err.message || 'Failed to load notifications.');
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredTopics = useMemo(() => {
    const subj = subjects.find((s) => s.name === subjectName);
    if (!subj) return [];
    return topics.filter((top) => top.subjectId === subj.id);
  }, [subjects, topics, subjectName]);

  async function handleSaveReminder(e) {
    e.preventDefault();
    if (!user) return;
    setError('');
    setNotice('');
    setSaving(true);

    const scheduledTime = to24HourTime(hour12, minute, meridiem);
    const displayTime = format12HourTime(scheduledTime);

    const resolvedTitle =
      title.trim() || `Study Reminder: ${subjectName}${topicName ? ` (${topicName})` : ''}`;
    const resolvedMessage =
      message.trim() ||
      `Scheduled study session for ${subjectName}${topicName ? ` — ${topicName}` : ''} on ${scheduledDate} at ${displayTime}.`;

    try {
      let emailStatus = sendEmail ? 'pending_schedule' : 'in_app_only';
      const reminderId = await createNotification(user.uid, {
        title: resolvedTitle.slice(0, 120),
        message: resolvedMessage.slice(0, 500),
        type,
        subjectName,
        topicName: topicName || 'All Topics',
        scheduledDate,
        scheduledTime,
        sendEmail,
        emailStatus,
      });

      if (sendEmail) {
        const emailRes = await apiRequest('/notifications/schedule-email', {
          method: 'POST',
          body: JSON.stringify({
            reminderId,
            title: resolvedTitle,
            message: resolvedMessage,
            subjectName,
            topicName: topicName || 'All Topics',
            scheduledDate,
            scheduledTime,
          }),
        });
        setNotice(emailRes.detail || 'Reminder scheduled.');
      } else {
        setNotice('In-app study reminder saved.');
      }

      setTitle('');
      setMessage('');
      setTopicName('');
      setShowForm(false);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not save reminder.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
            <Bell className="h-6 w-6 text-amber-500" />
            {t('nav.notifications')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Schedule study reminders by subject, date, and time with email alerts to{' '}
            <strong>{user?.email}</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Close Form' : 'Add Study Reminder'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSaveReminder}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-semibold">Set Study Reminder</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Subject</label>
              <select
                value={subjectName}
                onChange={(e) => {
                  setSubjectName(e.target.value);
                  setTopicName('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="General Study">General Study</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Topic</label>
              <select
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">All / General Topics</option>
                {filteredTopics.map((top) => (
                  <option key={top.id} value={top.name}>
                    {top.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Date</label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Time (AM / PM)</label>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Hour"
                  value={hour12}
                  onChange={(e) => setHour12(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {Array.from({ length: 12 }, (_, idx) => String(idx + 1)).map((h) => (
                    <option key={h} value={h}>
                      {h.padStart(2, '0')}
                    </option>
                  ))}
                </select>
                <span className="text-sm font-semibold text-slate-400">:</span>
                <select
                  aria-label="Minute"
                  value={minute}
                  onChange={(e) => setMinute(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {Array.from({ length: 60 }, (_, idx) => String(idx).padStart(2, '0')).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="AM or PM"
                  value={meridiem}
                  onChange={(e) => setMeridiem(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="reminder">Study Reminder</option>
                <option value="assessment">Exam / Assessment</option>
                <option value="system">Revision Goal</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              Reminder Title (optional)
            </label>
            <input
              type="text"
              placeholder={`e.g. Revise ${subjectName}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Notes (optional)</label>
            <textarea
              rows={2}
              placeholder="Chapters to cover, practice goals, etc..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
            />
            <Mail className="h-4 w-4 text-indigo-500" />
            <span>
              Send email notification to registered email ({user?.email || 'N/A'}) at
              this date & time
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? 'Scheduling...' : 'Set Reminder'}
          </button>
        </form>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
            No notifications yet.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                item.read
                  ? 'border-slate-200 bg-white opacity-75 dark:border-slate-800 dark:bg-slate-900'
                  : 'border-indigo-200 bg-indigo-50/50 dark:border-indigo-900 dark:bg-indigo-950/20'
              }`}
            >
              <div>
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {item.message}
                </p>
                {(item.scheduledDate || item.subjectName) && (
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {item.scheduledDate} {format12HourTime(item.scheduledTime)}
                    </span>
                    {item.subjectName && <span>• {item.subjectName}</span>}
                    {item.sendEmail && <span>• Email alert enabled</span>}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {!item.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      await markNotificationRead(item.id);
                      await loadAll();
                    }}
                    className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                    title="Mark as read"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await deleteNotification(item.id);
                    await loadAll();
                  }}
                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                  title="Delete notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
