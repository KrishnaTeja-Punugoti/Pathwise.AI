import { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarDays,
  CheckSquare,
  FileText,
  Flame,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import PathWiseLogo from '../components/common/PathWiseLogo';
import FloatingAiChatbot from '../components/common/FloatingAiChatbot';
import { useTheme } from '../context/ThemeContext';
import { logout } from '../firebase/authService';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';

const STUDENT_NAV = [
  { to: '/student/overview', key: 'nav.overview', icon: LayoutDashboard },
  { to: '/student/profile', key: 'nav.profile', icon: User },
  { to: '/student/subjects', key: 'nav.subjects', icon: BookOpen },
  { to: '/student/studysync', key: 'nav.studysync', icon: CalendarDays },
  { to: '/student/studyheatmap', key: 'nav.studyheatmap', icon: Flame },
  { to: '/student/assistant', key: 'nav.assistant', icon: Bot },
  { to: '/student/assessments', key: 'nav.assessments', icon: CheckSquare },
  { to: '/student/materials', key: 'nav.materials', icon: FileText },
  { to: '/student/notifications', key: 'nav.notifications', icon: Bell },
  { to: '/student/settings', key: 'nav.settings', icon: Settings },
];

export default function StudentLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useTranslation();
  const { user, profile } = useAuth();

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <PathWiseLogo variant="full" size="small" />
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                PathWise
              </span>
              <span className="block text-[10px] font-medium text-indigo-600 dark:text-indigo-400">
                AI Learning
              </span>
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {STUDENT_NAV.map(({ to, key, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t(key)}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <PathWiseLogo variant="icon" size="small" className="lg:hidden" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              <BarChart3 className="h-3.5 w-3.5" />
              {t('common.studentPortal')}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <select
              aria-label={t('common.language')}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="en">English</option>
              <option value="te">తెలుగు</option>
              <option value="hi">हिन्दी</option>
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('common.lightMode')}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('common.darkMode')}</span>
                </>
              )}
            </button>

            {user && (
              <div className="flex items-center gap-2">
                <span className="hidden text-xs font-medium text-slate-600 dark:text-slate-300 md:inline">
                  {profile?.displayName || user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  {t('common.signOut')}
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
      <FloatingAiChatbot />
    </div>
  );
}
