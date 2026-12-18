import { useEffect, useState } from 'react';
import { BookOpen, Bot, CalendarDays, Clock, Flame, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getUserSubjects, getUserTopics } from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

export default function StudentOverviewPage() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const [counts, setCounts] = useState({ subjects: 0, topics: 0 });

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([getUserSubjects(user.uid), getUserTopics(user.uid)])
      .then(([subs, tops]) => {
        if (active) {
          setCounts({ subjects: subs.length, topics: tops.length });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const moduleCards = [
    {
      to: '/student/studysync',
      title: t('nav.studysync'),
      desc: 'Plan daily & weekly study schedules with AI assistance.',
      icon: CalendarDays,
      color: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      to: '/student/studyheatmap',
      title: t('nav.studyheatmap'),
      desc: 'Visualize strong, average, and weak topics.',
      icon: Flame,
      color: 'text-amber-600 dark:text-amber-400',
    },
    {
      to: '/student/assistant',
      title: t('nav.assistant'),
      desc: 'Ask questions and practice from uploaded PDF notes.',
      icon: Bot,
      color: 'text-emerald-600 dark:text-emerald-400',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Welcome back, {profile?.displayName || user?.displayName || 'Student'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {t('brand.tagline')}
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <BookOpen className="h-4 w-4 text-indigo-500" />
              {t('nav.subjects')}
            </div>
            <p className="mt-2 text-2xl font-bold">{counts.subjects}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Layers className="h-4 w-4 text-emerald-500" />
              Topics Tracked
            </div>
            <p className="mt-2 text-2xl font-bold">{counts.topics}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Clock className="h-4 w-4 text-amber-500" />
              Daily Study Target
            </div>
            <p className="mt-2 text-2xl font-bold">
              {profile?.dailyStudyHours ?? 2} hrs
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {moduleCards.map(({ to, title, desc, icon: Icon, color }) => (
          <Link
            key={to}
            to={to}
            className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
          >
            <div className="flex items-center gap-3">
              <Icon className={`h-5 w-5 ${color}`} />
              <h2 className="font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                {title}
              </h2>
            </div>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {desc}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
